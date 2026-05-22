import express from 'express';
import { authGuard } from '../middleware/authGuard.js';
import { createPaymentOrder, verifyPayment } from '../services/razorpay.js';
import { supabase } from '../services/supabase.js';
import { demoPaymentIds, isDemoPaymentEnabled } from '../utils/demoPayment.js';
import { asyncHandler, fail, ok } from '../utils/http.js';
import { paymentConfirmationError } from '../utils/paymentConfirmation.js';
import { refundSwapPayments } from '../utils/refunds.js';
import {
  allSwapPaymentsPaid,
  shouldCreateSwapTransaction,
  swapAvailabilityError
} from '../utils/swapPayment.js';

const router = express.Router();
const depositRate = 0.15;

router.get('/opportunities', authGuard, asyncHandler(async (req, res) => {
  let query = supabase
    .from('listings')
    .select('*, seller:users!seller_id(id, name, avatar_url, trust_score, verified)')
    .contains('available_for', ['swap'])
    .eq('status', 'active')
    .neq('seller_id', req.user.id)
    .limit(60);
  if (req.query.category) query = query.eq('category', req.query.category);
  if (req.query.size) query = query.eq('size', req.query.size);
  const { data, error } = await query;
  if (error) return fail(res, 400, 'Could not load swap listings');
  ok(res, data || []);
}));

router.get('/me', authGuard, asyncHandler(async (req, res) => {
  const { data } = await supabase
    .from('swaps')
    .select('*, listing_a:listings!listing_id_a(id, title, images, price, status, available_for), listing_b:listings!listing_id_b(id, title, images, price, status, available_for), payments:swap_payments(*)')
    .or(`user_a.eq.${req.user.id},user_b.eq.${req.user.id}`)
    .order('created_at', { ascending: false });
  ok(res, data || []);
}));

router.get('/:id', authGuard, asyncHandler(async (req, res) => {
  const { data } = await supabase
    .from('swaps')
    .select('*, listing_a:listings!listing_id_a(*), listing_b:listings!listing_id_b(*), payments:swap_payments(*)')
    .eq('id', req.params.id)
    .maybeSingle();
  if (!data) return fail(res, 404, 'Swap not found');
  if (data.user_a !== req.user.id && data.user_b !== req.user.id) return fail(res, 403, 'Forbidden');
  ok(res, data);
}));

router.post('/', authGuard, asyncHandler(async (req, res) => {
  const { listing_id_a, listing_id_b } = req.body;
  const [{ data: listingA }, { data: listingB }] = await Promise.all([
    supabase.from('listings').select('*').eq('id', listing_id_a).maybeSingle(),
    supabase.from('listings').select('*').eq('id', listing_id_b).maybeSingle()
  ]);
  if (!listingA || !listingB) return fail(res, 404, 'One or both listings were not found');
  if (listingA.seller_id !== req.user.id) return fail(res, 403, 'Your swap item must belong to you');
  if (listingB.seller_id === req.user.id) return fail(res, 400, 'Cannot swap with yourself');
  const availabilityError = swapAvailabilityError({ listingA, listingB });
  if (availabilityError) return fail(res, 400, availabilityError);

  const valueA = Number(listingA.price);
  const valueB = Number(listingB.price);
  const gap = Math.abs(valueA - valueB);
  const gapPayer = valueA < valueB ? listingA.seller_id : listingB.seller_id;
  const depositA = Math.round(valueA * depositRate);
  const depositB = Math.round(valueB * depositRate);

  const { data: swap, error } = await supabase
    .from('swaps')
    .insert({
      listing_id_a,
      listing_id_b,
      user_a: listingA.seller_id,
      user_b: listingB.seller_id,
      value_a: valueA,
      value_b: valueB,
      gap_payment: gap,
      gap_payer: gapPayer,
      deposit_a: depositA,
      deposit_b: depositB
    })
    .select()
    .single();
  if (error) return fail(res, 400, 'Could not propose swap');

  await supabase.from('notifications').insert({
    user_id: listingB.seller_id,
    type: 'swap_matched',
    title: 'Swap proposal received',
    content: `${req.profile?.name || 'Someone'} wants to swap for ${listingB.title}.`,
    metadata: { swap_id: swap.id }
  });
  ok(res, swap, 201);
}));

router.put('/:id/confirm', authGuard, asyncHandler(async (req, res) => {
  const { data: swap } = await supabase
    .from('swaps')
    .select('*, listing_a:listings!listing_id_a(status, available_for), listing_b:listings!listing_id_b(status, available_for)')
    .eq('id', req.params.id)
    .maybeSingle();
  if (!swap) return fail(res, 404, 'Swap not found');
  if (swap.user_b !== req.user.id) return fail(res, 403, 'Only recipient can accept');
  if (swap.status !== 'pending') return fail(res, 400, 'Only pending swaps can be accepted');
  const availabilityError = swapAvailabilityError({ listingA: swap.listing_a, listingB: swap.listing_b });
  if (availabilityError) {
    await supabase.from('swaps').update({ status: 'cancelled' }).eq('id', swap.id).eq('status', 'pending');
    return fail(res, 400, availabilityError);
  }

  const dueA = Number(swap.deposit_a) + (swap.gap_payer === swap.user_a ? Number(swap.gap_payment) : 0);
  const dueB = Number(swap.deposit_b) + (swap.gap_payer === swap.user_b ? Number(swap.gap_payment) : 0);

  const { data, error } = await supabase.from('swaps').update({ status: 'payment_pending' }).eq('id', swap.id).select().single();
  if (error) return fail(res, 400, 'Could not accept swap');
  await supabase.from('swap_payments').upsert([
    { swap_id: swap.id, user_id: swap.user_a, amount_due: dueA },
    { swap_id: swap.id, user_id: swap.user_b, amount_due: dueB }
  ], { onConflict: 'swap_id,user_id' });
  ok(res, data);
}));

router.post('/:id/payment-order', authGuard, asyncHandler(async (req, res) => {
  const { data: payment } = await supabase
    .from('swap_payments')
    .select('*')
    .eq('swap_id', req.params.id)
    .eq('user_id', req.user.id)
    .maybeSingle();
  if (!payment) return fail(res, 404, 'Swap payment not found');
  if (payment.status === 'paid') return fail(res, 400, 'Swap payment is already recorded');
  const { data: swap } = await supabase
    .from('swaps')
    .select('status, listing_a:listings!listing_id_a(status, available_for), listing_b:listings!listing_id_b(status, available_for)')
    .eq('id', req.params.id)
    .maybeSingle();
  if (!swap || swap.status !== 'payment_pending') return fail(res, 400, 'Swap is not waiting for payment');
  const availabilityError = swapAvailabilityError({ listingA: swap.listing_a, listingB: swap.listing_b });
  if (availabilityError) return fail(res, 400, availabilityError);

  const order = await createPaymentOrder(payment.amount_due, { swap_id: req.params.id });
  await supabase.from('swap_payments').update({ razorpay_order_id: order.id }).eq('id', payment.id);
  ok(res, { order_id: order.id, amount: order.amount, currency: order.currency, key_id: process.env.RAZORPAY_KEY_ID });
}));

router.put('/:id/pay-gap', authGuard, asyncHandler(async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return fail(res, 400, 'Razorpay order, payment, and signature are required');
  }

  const { data: existingPayment } = await supabase
    .from('swap_payments')
    .select('*')
    .eq('swap_id', req.params.id)
    .eq('user_id', req.user.id)
    .maybeSingle();
  if (!existingPayment) return fail(res, 404, 'Swap payment not found');
  const { data: swapForPayment } = await supabase
    .from('swaps')
    .select('*, listing_a:listings!listing_id_a(status, available_for), listing_b:listings!listing_id_b(status, available_for)')
    .eq('id', req.params.id)
    .maybeSingle();
  if (!swapForPayment) return fail(res, 404, 'Swap not found');
  if (!['payment_pending', 'escrow_held'].includes(swapForPayment.status)) return fail(res, 400, 'Swap is not payable');
  const availabilityError = swapAvailabilityError({ listingA: swapForPayment.listing_a, listingB: swapForPayment.listing_b });
  if (availabilityError) return fail(res, 400, availabilityError);
  if (existingPayment.status === 'paid') {
    if (existingPayment.razorpay_order_id && existingPayment.razorpay_order_id !== razorpay_order_id) {
      return fail(res, 400, 'Razorpay order does not match this payment');
    }
    const { data: currentPayments } = await supabase.from('swap_payments').select('*').eq('swap_id', req.params.id);
    return ok(res, {
      paid: true,
      all_paid: allSwapPaymentsPaid(currentPayments || []),
      transaction_id: swapForPayment.transaction_id || null
    });
  }
  if (swapForPayment.status !== 'payment_pending') return fail(res, 400, 'Swap is not waiting for payment');

  const confirmationError = paymentConfirmationError({
    record: existingPayment,
    orderId: razorpay_order_id,
    allowedStatuses: ['pending'],
    confirmedStatuses: ['paid', 'refunded'],
    recordName: 'Swap payment'
  });
  if (confirmationError) return fail(res, 400, confirmationError);

  if (!verifyPayment({ orderId: razorpay_order_id, paymentId: razorpay_payment_id, signature: razorpay_signature })) {
    return fail(res, 400, 'Payment verification failed');
  }

  const { data: payment, error: paymentError } = await supabase
    .from('swap_payments')
    .update({
      status: 'paid',
      amount_paid: Number(existingPayment.amount_due),
      razorpay_order_id,
      razorpay_payment_id
    })
    .eq('swap_id', req.params.id)
    .eq('user_id', req.user.id)
    .eq('status', 'pending')
    .eq('razorpay_order_id', razorpay_order_id)
    .select()
    .single();
  if (paymentError || !payment) return fail(res, 400, 'Could not record swap payment');

  const { data: payments } = await supabase.from('swap_payments').select('*').eq('swap_id', req.params.id);
  const allPaid = allSwapPaymentsPaid(payments || []);
  let transactionId = null;
  if (allPaid) {
    transactionId = swapForPayment.transaction_id;
    if (shouldCreateSwapTransaction({ payments: payments || [], transactionId: swapForPayment.transaction_id })) {
      const { data: txn, error: transactionError } = await supabase
        .from('transactions')
        .insert({
          buyer_id: swapForPayment.user_a,
          seller_id: swapForPayment.user_b,
          listing_id: swapForPayment.listing_id_b,
          type: 'swap',
          status: 'escrow_held',
          escrow_status: 'held',
          amount: Number(swapForPayment.gap_payment) + Number(swapForPayment.deposit_a) + Number(swapForPayment.deposit_b),
          delivery_type: 'meetup'
        })
        .select()
        .single();
      if (transactionError) return fail(res, 400, 'Could not create swap transaction');
      transactionId = txn.id;
      await supabase.from('swaps').update({ status: 'escrow_held', transaction_id: txn.id }).eq('id', swapForPayment.id);
      await supabase.from('listings').update({ status: 'reserved' }).in('id', [swapForPayment.listing_id_a, swapForPayment.listing_id_b]);
      await supabase.from('notifications').insert([
        { user_id: swapForPayment.user_a, type: 'swap_matched', title: 'Swap escrow held', content: 'Both swap payments are held. Schedule the handoff from the order page.', metadata: { swap_id: swapForPayment.id, transaction_id: txn.id } },
        { user_id: swapForPayment.user_b, type: 'swap_matched', title: 'Swap escrow held', content: 'Both swap payments are held. Schedule the handoff from the order page.', metadata: { swap_id: swapForPayment.id, transaction_id: txn.id } }
      ]);
    }
  }

  ok(res, { paid: true, all_paid: allPaid, transaction_id: transactionId });
}));

router.put('/:id/demo-pay-gap', authGuard, asyncHandler(async (req, res) => {
  if (!isDemoPaymentEnabled()) return fail(res, 403, 'Demo payment shortcut is disabled');
  const { data: existingPayment } = await supabase
    .from('swap_payments')
    .select('*')
    .eq('swap_id', req.params.id)
    .eq('user_id', req.user.id)
    .maybeSingle();
  if (!existingPayment) return fail(res, 404, 'Swap payment not found');

  const { data: swapForPayment } = await supabase
    .from('swaps')
    .select('*, listing_a:listings!listing_id_a(status, available_for), listing_b:listings!listing_id_b(status, available_for)')
    .eq('id', req.params.id)
    .maybeSingle();
  if (!swapForPayment) return fail(res, 404, 'Swap not found');
  if (!['payment_pending', 'escrow_held'].includes(swapForPayment.status)) return fail(res, 400, 'Swap is not payable');
  const availabilityError = swapAvailabilityError({ listingA: swapForPayment.listing_a, listingB: swapForPayment.listing_b });
  if (availabilityError) return fail(res, 400, availabilityError);
  if (existingPayment.status === 'paid') {
    const { data: currentPayments } = await supabase.from('swap_payments').select('*').eq('swap_id', req.params.id);
    return ok(res, {
      paid: true,
      all_paid: allSwapPaymentsPaid(currentPayments || []),
      transaction_id: swapForPayment.transaction_id || null
    });
  }
  if (swapForPayment.status !== 'payment_pending') return fail(res, 400, 'Swap is not waiting for payment');

  const ids = demoPaymentIds('swap', existingPayment.id);
  const orderId = existingPayment.razorpay_order_id || ids.orderId;
  const { data: payment, error: paymentError } = await supabase
    .from('swap_payments')
    .update({
      status: 'paid',
      amount_paid: Number(existingPayment.amount_due),
      razorpay_order_id: orderId,
      razorpay_payment_id: ids.paymentId
    })
    .eq('swap_id', req.params.id)
    .eq('user_id', req.user.id)
    .eq('status', 'pending')
    .select()
    .single();
  if (paymentError || !payment) return fail(res, 400, 'Could not record demo swap payment');

  const { data: payments } = await supabase.from('swap_payments').select('*').eq('swap_id', req.params.id);
  const allPaid = allSwapPaymentsPaid(payments || []);
  let transactionId = null;
  if (allPaid) {
    transactionId = swapForPayment.transaction_id;
    if (shouldCreateSwapTransaction({ payments: payments || [], transactionId: swapForPayment.transaction_id })) {
      const { data: txn, error: transactionError } = await supabase
        .from('transactions')
        .insert({
          buyer_id: swapForPayment.user_a,
          seller_id: swapForPayment.user_b,
          listing_id: swapForPayment.listing_id_b,
          type: 'swap',
          status: 'escrow_held',
          escrow_status: 'held',
          amount: Number(swapForPayment.gap_payment) + Number(swapForPayment.deposit_a) + Number(swapForPayment.deposit_b),
          delivery_type: 'meetup'
        })
        .select()
        .single();
      if (transactionError) return fail(res, 400, 'Could not create swap transaction');
      transactionId = txn.id;
      await supabase.from('swaps').update({ status: 'escrow_held', transaction_id: txn.id }).eq('id', swapForPayment.id);
      await supabase.from('listings').update({ status: 'reserved' }).in('id', [swapForPayment.listing_id_a, swapForPayment.listing_id_b]);
      await supabase.from('notifications').insert([
        { user_id: swapForPayment.user_a, type: 'swap_matched', title: 'Swap escrow held', content: 'Both swap payments are held. Schedule the handoff from the order page.', metadata: { swap_id: swapForPayment.id, transaction_id: txn.id, demo_payment: true } },
        { user_id: swapForPayment.user_b, type: 'swap_matched', title: 'Swap escrow held', content: 'Both swap payments are held. Schedule the handoff from the order page.', metadata: { swap_id: swapForPayment.id, transaction_id: txn.id, demo_payment: true } }
      ]);
    }
  }

  ok(res, { paid: true, all_paid: allPaid, transaction_id: transactionId });
}));

router.put('/:id/cancel', authGuard, asyncHandler(async (req, res) => {
  const { data: swap } = await supabase.from('swaps').select('*').eq('id', req.params.id).maybeSingle();
  if (!swap) return fail(res, 404, 'Swap not found');
  if (swap.user_a !== req.user.id && swap.user_b !== req.user.id) return fail(res, 403, 'Forbidden');
  let swapRefunds = null;
  if (['payment_pending', 'escrow_held'].includes(swap.status)) {
    try {
      swapRefunds = await refundSwapPayments({ swapId: swap.id, reason: 'swap_cancelled' });
    } catch (error) {
      return fail(res, error.status || 400, error.message || 'Could not refund swap payments', error.code);
    }
  }
  await supabase.from('swaps').update({ status: 'cancelled' }).eq('id', swap.id);
  if (swap.transaction_id) {
    await supabase.from('transactions').update({
      status: 'cancelled',
      escrow_status: 'refunded',
      refunded_amount: swapRefunds?.total_refunded || 0,
      refund_status: swapRefunds?.refund_status || 'not_required',
      refund_metadata: {
        reason: 'swap_cancelled',
        swap_refunds: (swapRefunds?.refunds || []).map(({ refund, payment, refundAmount }) => ({
          payment_id: payment.razorpay_payment_id,
          refund_id: refund.id,
          amount: refundAmount
        }))
      }
    }).eq('id', swap.transaction_id);
  }
  if (swap.transaction_id || swap.status === 'escrow_held') {
    await supabase
      .from('listings')
      .update({ status: 'active', reserved_for: null, reserved_until: null })
      .in('id', [swap.listing_id_a, swap.listing_id_b])
      .eq('status', 'reserved');
  }
  ok(res, { cancelled: true });
}));

export default router;
