import express from 'express';
import { releaseExpiredReturnWindows } from '../jobs/returnWindowRelease.js';
import { adminGuard } from '../middleware/adminGuard.js';
import { supabase } from '../services/supabase.js';
import { applyHandoffSideEffects } from '../utils/handoff.js';
import { asyncHandler, fail, ok } from '../utils/http.js';
import { refundEscrowForTransaction } from '../utils/refunds.js';
import { recalculateTrustScore } from '../utils/trustScore.js';

const router = express.Router();

router.get('/stats', adminGuard, asyncHandler(async (req, res) => {
  const [
    { count: users },
    { count: listings },
    { count: transactions },
    { count: openDisputes },
    { count: activeRentals },
    { data: recentTransactions },
    { data: completed },
    { data: impact }
  ] = await Promise.all([
    supabase.from('users').select('*', { count: 'exact', head: true }),
    supabase.from('listings').select('*', { count: 'exact', head: true }),
    supabase.from('transactions').select('*', { count: 'exact', head: true }),
    supabase.from('disputes').select('*', { count: 'exact', head: true }).neq('status', 'resolved'),
    supabase.from('rentals').select('*', { count: 'exact', head: true }).eq('status', 'active'),
    supabase.from('transactions').select('id, amount, type, status, created_at').order('created_at', { ascending: false }).limit(10),
    supabase.from('transactions').select('amount').eq('status', 'completed'),
    supabase.from('sustainability_log').select('co2_saved_kg, water_saved_l')
  ]);

  ok(res, {
    users: users || 0,
    listings: listings || 0,
    transactions: transactions || 0,
    open_disputes: openDisputes || 0,
    active_rentals: activeRentals || 0,
    total_revenue: (completed || []).reduce((sum, row) => sum + Number(row.amount || 0), 0),
    sustainability: {
      co2_saved_kg: (impact || []).reduce((sum, row) => sum + Number(row.co2_saved_kg || 0), 0),
      water_saved_l: (impact || []).reduce((sum, row) => sum + Number(row.water_saved_l || 0), 0)
    },
    recent_transactions: recentTransactions || []
  });
}));

router.get('/users', adminGuard, asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page || '1', 10), 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit || '30', 10), 1), 100);
  const offset = (page - 1) * limit;
  let query = supabase
    .from('users')
    .select('*', { count: 'exact' })
    .range(offset, offset + limit - 1)
    .order('created_at', { ascending: false });
  if (req.query.q) query = query.or(`name.ilike.%${req.query.q}%,email.ilike.%${req.query.q}%`);
  const { data, count, error } = await query;
  if (error) return fail(res, 400, 'Could not load users');
  ok(res, { users: data || [], total: count || 0, page });
}));

router.put('/users/:userId/trust-score', adminGuard, asyncHandler(async (req, res) => {
  const updates = {};
  if (req.body.trust_score !== undefined) {
    const score = Number(req.body.trust_score);
    if (!Number.isFinite(score) || score < 0 || score > 5) return fail(res, 400, 'trust_score must be between 0 and 5');
    updates.trust_score = score;
  }
  if (req.body.verified !== undefined) updates.verified = Boolean(req.body.verified);
  if (!Object.keys(updates).length) return fail(res, 400, 'No valid updates provided');

  const { data, error } = await supabase.from('users').update(updates).eq('id', req.params.userId).select().single();
  if (error) return fail(res, 400, 'Could not update user');

  if (updates.verified !== undefined && updates.trust_score === undefined) {
    const recalculated = await recalculateTrustScore(req.params.userId);
    return ok(res, recalculated || data);
  }

  ok(res, data);
}));

router.get('/listings', adminGuard, asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page || '1', 10), 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit || '30', 10), 1), 100);
  const offset = (page - 1) * limit;
  let query = supabase
    .from('listings')
    .select('*, seller:users!seller_id(id, name, email)', { count: 'exact' })
    .range(offset, offset + limit - 1)
    .order('created_at', { ascending: false });
  if (req.query.status) query = query.eq('status', req.query.status);
  const { data, count, error } = await query;
  if (error) return fail(res, 400, 'Could not load listings');
  ok(res, { listings: data || [], total: count || 0, page });
}));

router.put('/listings/:id/force-delist', adminGuard, asyncHandler(async (req, res) => {
  const { data, error } = await supabase
    .from('listings')
    .update({ status: 'delisted', delisted_at: new Date().toISOString() })
    .eq('id', req.params.id)
    .select()
    .single();
  if (error) return fail(res, 400, 'Could not delist listing');
  ok(res, data);
}));

router.get('/noshow-flags', adminGuard, asyncHandler(async (req, res) => {
  const { data, error } = await supabase
    .from('meetups')
    .select('*, transaction:transactions(id, amount, buyer_id, seller_id, type, status, listing_id, listing:listings(id, title, images, category))')
    .in('status', ['buyer_noshow', 'seller_noshow', 'disputed'])
    .order('created_at', { ascending: false });
  if (error) return fail(res, 400, 'Could not load no-show flags');
  ok(res, data || []);
}));

router.put('/noshow-flags/:id/resolve', adminGuard, asyncHandler(async (req, res) => {
  const { action } = req.body;
  if (!['complete_handoff', 'refund_buyer', 'mark_disputed'].includes(action)) {
    return fail(res, 400, 'Invalid no-show action');
  }

  const { data: meetup } = await supabase
    .from('meetups')
    .select('*, transaction:transactions(*, listing:listings(category))')
    .eq('id', req.params.id)
    .maybeSingle();
  if (!meetup?.transaction) return fail(res, 404, 'No-show record not found');
  const txn = meetup.transaction;

  if (action === 'mark_disputed') {
    await Promise.all([
      supabase.from('meetups').update({ status: 'disputed' }).eq('id', meetup.id),
      supabase.from('transactions').update({ status: 'disputed' }).eq('id', txn.id)
    ]);
  }

  if (action === 'refund_buyer') {
    let refundUpdate = {};
    if (txn.escrow_status === 'held' || txn.escrow_status === 'release_pending') {
      try {
        ({ update: refundUpdate } = await refundEscrowForTransaction({
          transaction: txn,
          reason: 'admin_noshow_refund',
          notes: { meetup_id: meetup.id }
        }));
      } catch (error) {
        return fail(res, 400, error.message || 'Could not refund payment');
      }
    }

    const updates = [
      supabase.from('transactions').update({ status: 'cancelled', escrow_status: 'refunded', ...refundUpdate }).eq('id', txn.id)
    ];
    if (txn.type === 'swap') {
      const { data: swap } = await supabase.from('swaps').select('id, listing_id_a, listing_id_b').eq('transaction_id', txn.id).maybeSingle();
      if (swap) {
        updates.push(supabase.from('swaps').update({ status: 'cancelled' }).eq('id', swap.id));
        updates.push(supabase.from('listings').update({ status: 'active', reserved_for: null, reserved_until: null }).in('id', [swap.listing_id_a, swap.listing_id_b]));
      }
    } else {
      updates.push(supabase.from('listings').update({ status: 'active', reserved_for: null, reserved_until: null }).eq('id', txn.listing_id));
      if (txn.type === 'rental') updates.push(supabase.from('rentals').update({ status: 'cancelled' }).eq('transaction_id', txn.id));
    }
    await Promise.all(updates);
  }

  if (action === 'complete_handoff') {
    const returnWindowEnd = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    await Promise.all([
      supabase.from('meetups').update({ status: 'completed', qr_used: true }).eq('id', meetup.id),
      supabase
        .from('transactions')
        .update({ status: 'return_window_open', escrow_status: 'release_pending', return_window_end: returnWindowEnd })
        .eq('id', txn.id)
    ]);
    await applyHandoffSideEffects(txn);
  }

  await supabase.from('notifications').insert([
    {
      user_id: txn.buyer_id,
      type: 'meetup_reminder',
      title: 'Meetup reviewed by admin',
      content: `Admin action: ${action.replaceAll('_', ' ')}.`,
      metadata: { transaction_id: txn.id, meetup_id: meetup.id }
    },
    {
      user_id: txn.seller_id,
      type: 'meetup_reminder',
      title: 'Meetup reviewed by admin',
      content: `Admin action: ${action.replaceAll('_', ' ')}.`,
      metadata: { transaction_id: txn.id, meetup_id: meetup.id }
    }
  ]);

  ok(res, { action });
}));

router.post('/release-windows', adminGuard, asyncHandler(async (req, res) => {
  const released = await releaseExpiredReturnWindows();
  ok(res, { released });
}));

export default router;
