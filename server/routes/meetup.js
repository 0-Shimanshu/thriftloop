import express from 'express';
import { activateMeetupGrace } from '../jobs/meetupGrace.js';
import { authGuard } from '../middleware/authGuard.js';
import { supabase } from '../services/supabase.js';
import { applyHandoffSideEffects } from '../utils/handoff.js';
import { meetupSchedulingError, validateMeetupSchedule } from '../utils/meetupSchedule.js';
import { createQrHash, verifyQrHash } from '../utils/qr.js';
import { asyncHandler, fail, ok } from '../utils/http.js';
import { refundEscrowForTransaction } from '../utils/refunds.js';
import { recalculateTrustScore } from '../utils/trustScore.js';

const router = express.Router();

router.post('/', authGuard, asyncHandler(async (req, res) => {
  const { transaction_id, scheduled_time, location_note } = req.body;
  if (!transaction_id) return fail(res, 400, 'Transaction is required');

  const schedule = validateMeetupSchedule({ scheduled_time, location_note });
  if (!schedule.ok) return fail(res, 400, schedule.message);

  const [{ data: txn }, { data: existingMeetup }] = await Promise.all([
    supabase.from('transactions').select('*').eq('id', transaction_id).maybeSingle(),
    supabase.from('meetups').select('id, status').eq('transaction_id', transaction_id).maybeSingle()
  ]);
  if (!txn) return fail(res, 404, 'Transaction not found');
  if (txn.seller_id !== req.user.id) return fail(res, 403, 'Only seller can schedule meetup');
  const scheduleError = meetupSchedulingError({ transaction: txn, existingMeetup });
  if (scheduleError) return fail(res, existingMeetup ? 409 : 400, scheduleError);

  const { data, error } = await supabase
    .from('meetups')
    .insert({
      transaction_id,
      scheduled_time: schedule.scheduled_time,
      location_note: schedule.location_note,
      qr_code: createQrHash(transaction_id)
    })
    .select()
    .single();
  if (error) return fail(res, 400, 'Could not schedule meetup');

  await supabase.from('notifications').insert([
    { user_id: txn.buyer_id, type: 'meetup_reminder', title: 'Meetup scheduled', content: `Meetup is scheduled for ${new Date(scheduled_time).toLocaleString()}.`, metadata: { transaction_id, meetup_id: data.id } },
    { user_id: txn.seller_id, type: 'meetup_reminder', title: 'Meetup scheduled', content: 'QR confirmation is ready for the buyer.', metadata: { transaction_id, meetup_id: data.id } }
  ]);
  ok(res, data, 201);
}));

router.get('/:transactionId', authGuard, asyncHandler(async (req, res) => {
  const { data: txn } = await supabase.from('transactions').select('*').eq('id', req.params.transactionId).maybeSingle();
  if (!txn) return fail(res, 404, 'Transaction not found');
  if (txn.buyer_id !== req.user.id && txn.seller_id !== req.user.id && req.profile?.role !== 'admin') return fail(res, 403, 'Forbidden');

  const { data } = await supabase
    .from('meetups')
    .select('*, transaction:transactions(id, buyer_id, seller_id, listing_id)')
    .eq('transaction_id', txn.id)
    .maybeSingle();
  if (!data) return fail(res, 404, 'Meetup not found');
  ok(res, await activateMeetupGrace(data, txn));
}));

router.post('/confirm', authGuard, asyncHandler(async (req, res) => {
  const { transaction_id, qr_hash } = req.body;
  const [{ data: txn }, { data: meetup }] = await Promise.all([
    supabase.from('transactions').select('*, listing:listings(category)').eq('id', transaction_id).maybeSingle(),
    supabase.from('meetups').select('*').eq('transaction_id', transaction_id).maybeSingle()
  ]);
  if (!txn || !meetup) return fail(res, 404, 'Meetup not found');
  if (txn.buyer_id !== req.user.id) return fail(res, 403, 'Only buyer can confirm meetup');
  if (meetup.qr_used) return fail(res, 400, 'QR has already been used');
  if (!verifyQrHash(qr_hash, meetup.qr_code)) return fail(res, 400, 'Invalid QR code');

  const active = await activateMeetupGrace(meetup, txn);
  if (active.grace_timer_start) {
    const elapsed = Date.now() - new Date(active.grace_timer_start).getTime();
    if (elapsed > 15 * 60 * 1000) return fail(res, 400, 'Grace period has expired');
  }

  await supabase.from('meetups').update({ status: 'completed', qr_used: true }).eq('id', meetup.id);
  const returnWindowEnd = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const { data } = await supabase
    .from('transactions')
    .update({ status: 'return_window_open', escrow_status: 'release_pending', return_window_end: returnWindowEnd })
    .eq('id', txn.id)
    .select()
    .single();
  await applyHandoffSideEffects(txn);
  ok(res, data);
}));

router.post('/noshow', authGuard, asyncHandler(async (req, res) => {
  const { transaction_id } = req.body;
  const [{ data: txn }, { data: meetup }] = await Promise.all([
    supabase.from('transactions').select('*').eq('id', transaction_id).maybeSingle(),
    supabase.from('meetups').select('*').eq('transaction_id', transaction_id).maybeSingle()
  ]);
  if (!txn || !meetup) return fail(res, 404, 'Meetup not found');
  const isBuyer = txn.buyer_id === req.user.id;
  const isSeller = txn.seller_id === req.user.id;
  if (!isBuyer && !isSeller) return fail(res, 403, 'Forbidden');

  const active = await activateMeetupGrace(meetup, txn);
  if (!active.grace_timer_start) return fail(res, 400, 'Grace timer has not started');
  if (Date.now() - new Date(active.grace_timer_start).getTime() < 15 * 60 * 1000) {
    return fail(res, 400, 'Grace period is still active');
  }

  const status = isBuyer ? 'seller_noshow' : 'buyer_noshow';
  const penalized = isBuyer ? txn.seller_id : txn.buyer_id;
  let refundUpdate = {};
  if (txn.escrow_status === 'held' || txn.escrow_status === 'release_pending') {
    try {
      ({ update: refundUpdate } = await refundEscrowForTransaction({
        transaction: txn,
        reason: status,
        notes: { meetup_id: meetup.id }
      }));
    } catch (error) {
      return fail(res, 400, error.message || 'Could not refund payment');
    }
  }

  await supabase.from('meetups').update({ status, noshow_filed_by: req.user.id }).eq('id', meetup.id);
  await supabase.from('transactions').update({ status: 'cancelled', escrow_status: 'refunded', ...refundUpdate }).eq('id', txn.id);
  if (txn.type === 'swap') {
    const { data: swap } = await supabase.from('swaps').select('id, listing_id_a, listing_id_b').eq('transaction_id', txn.id).maybeSingle();
    if (swap) {
      await Promise.all([
        supabase.from('swaps').update({ status: 'cancelled' }).eq('id', swap.id),
        supabase.from('listings').update({ status: 'active', reserved_for: null, reserved_until: null }).in('id', [swap.listing_id_a, swap.listing_id_b])
      ]);
    }
  } else {
    await supabase.from('listings').update({ status: 'active', reserved_for: null, reserved_until: null }).eq('id', txn.listing_id);
    if (txn.type === 'rental') await supabase.from('rentals').update({ status: 'cancelled' }).eq('transaction_id', txn.id);
  }
  if (txn.listing_id) await supabase.rpc('increment_listing_views', { listing_id: txn.listing_id });
  await recalculateTrustScore(penalized);
  ok(res, { status });
}));

export default router;
