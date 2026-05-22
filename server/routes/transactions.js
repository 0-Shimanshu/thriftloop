import express from 'express';
import { authGuard } from '../middleware/authGuard.js';
import { createPaymentOrder, verifyPayment } from '../services/razorpay.js';
import { supabase } from '../services/supabase.js';
import { demoPaymentIds, isDemoPaymentEnabled } from '../utils/demoPayment.js';
import { cleanDeliveryAddress } from '../utils/deliveryAddress.js';
import { effectiveListingPrice, isOfferExpired, validateOfferCheckout } from '../utils/offerPricing.js';
import { applyHandoffSideEffects, manualHandoffError } from '../utils/handoff.js';
import { asyncHandler, fail, ok } from '../utils/http.js';
import { fulfillmentChangeError } from '../utils/meetupSchedule.js';
import { paymentConfirmationError } from '../utils/paymentConfirmation.js';
import { refundEscrowForTransaction } from '../utils/refunds.js';

const router = express.Router();

router.get('/me', authGuard, asyncHandler(async (req, res) => {
  const role = req.query.role === 'seller' ? 'seller_id' : 'buyer_id';
  const { data, error } = await supabase
    .from('transactions')
    .select('*, listing:listings(id, title, images, price, category, status), meetup:meetups(*)')
    .eq(role, req.user.id)
    .order('created_at', { ascending: false });
  if (error) return fail(res, 400, 'Could not load transactions');
  ok(res, data || []);
}));

router.get('/:id', authGuard, asyncHandler(async (req, res) => {
  const { data, error } = await supabase
    .from('transactions')
    .select('*, listing:listings(*), meetup:meetups(*), disputes(id, status, type)')
    .eq('id', req.params.id)
    .maybeSingle();
  if (error || !data) return fail(res, 404, 'Transaction not found');
  if (data.buyer_id !== req.user.id && data.seller_id !== req.user.id && req.profile?.role !== 'admin') {
    return fail(res, 403, 'Not part of this transaction');
  }
  ok(res, data);
}));

router.post('/', authGuard, asyncHandler(async (req, res) => {
  const { listing_id, type = 'buy', delivery_type = 'meetup', offer_id } = req.body;
  const { data: listing } = await supabase.from('listings').select('*').eq('id', listing_id).maybeSingle();
  if (!listing) return fail(res, 404, 'Listing not found');
  if (listing.seller_id === req.user.id) return fail(res, 400, 'You cannot buy your own item');
  if (!listing.available_for?.includes(type)) return fail(res, 400, `Listing is not available for ${type}`);

  let amount = effectiveListingPrice(listing);
  let acceptedOffer = null;
  if (offer_id) {
    const { data: offer } = await supabase.from('offers').select('*').eq('id', offer_id).maybeSingle();
    const checkout = validateOfferCheckout({ listing, offer, buyerId: req.user.id, type });
    if (!checkout.ok) {
      if (offer?.status === 'accepted' && isOfferExpired(offer)) {
        await Promise.all([
          supabase.from('offers').update({ status: 'expired' }).eq('id', offer.id).eq('status', 'accepted'),
          supabase
            .from('listings')
            .update({ status: 'active', reserved_for: null, reserved_until: null })
            .eq('id', listing.id)
            .eq('reserved_for', req.user.id)
            .eq('status', 'reserved')
        ]);
      }
      return fail(res, 400, checkout.message);
    }
    amount = checkout.amount;
    acceptedOffer = offer;
  } else if (listing.status !== 'active') {
    return fail(res, 400, 'Listing is not available');
  }

  const { data: transaction, error } = await supabase
    .from('transactions')
    .insert({
      buyer_id: req.user.id,
      seller_id: listing.seller_id,
      listing_id,
      offer_id: acceptedOffer?.id || null,
      type,
      amount,
      delivery_type,
      status: 'pending',
      escrow_status: 'pending'
    })
    .select()
    .single();
  if (error) return fail(res, 400, 'Could not start transaction');

  await supabase
    .from('listings')
    .update({ status: 'reserved', reserved_for: req.user.id, reserved_until: new Date(Date.now() + 30 * 60 * 1000).toISOString() })
    .eq('id', listing_id);

  if (acceptedOffer) {
    await supabase
      .from('offers')
      .update({ status: 'declined' })
      .eq('listing_id', listing_id)
      .neq('id', acceptedOffer.id)
      .in('status', ['pending', 'countered']);
  }

  ok(res, transaction, 201);
}));

router.post('/payment-order', authGuard, asyncHandler(async (req, res) => {
  const { transaction_id } = req.body;
  const { data: txn } = await supabase
    .from('transactions')
    .select('*')
    .eq('id', transaction_id)
    .eq('buyer_id', req.user.id)
    .maybeSingle();
  if (!txn) return fail(res, 404, 'Transaction not found');
  if (!['pending', 'payment_created'].includes(txn.status)) return fail(res, 400, 'Payment cannot be created now');

  const order = await createPaymentOrder(txn.amount, { transaction_id: txn.id });
  await supabase
    .from('transactions')
    .update({ status: 'payment_created', razorpay_order_id: order.id })
    .eq('id', txn.id);

  ok(res, {
    order_id: order.id,
    amount: order.amount,
    currency: order.currency,
    key_id: process.env.RAZORPAY_KEY_ID
  });
}));

router.post('/confirm-payment', authGuard, asyncHandler(async (req, res) => {
  const { transaction_id, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return fail(res, 400, 'Razorpay order, payment, and signature are required');
  }

  const { data: existingTxn } = await supabase
    .from('transactions')
    .select('*')
    .eq('id', transaction_id)
    .eq('buyer_id', req.user.id)
    .maybeSingle();
  if (!existingTxn) return fail(res, 404, 'Transaction not found');

  const confirmationError = paymentConfirmationError({
    record: existingTxn,
    orderId: razorpay_order_id
  });
  if (confirmationError) return fail(res, 400, confirmationError);

  const valid = verifyPayment({ orderId: razorpay_order_id, paymentId: razorpay_payment_id, signature: razorpay_signature });
  if (!valid) return fail(res, 400, 'Payment verification failed');

  const { data: txn, error } = await supabase
    .from('transactions')
    .update({
      status: 'escrow_held',
      escrow_status: 'held',
      razorpay_order_id,
      razorpay_payment_id
    })
    .eq('id', transaction_id)
    .eq('buyer_id', req.user.id)
    .eq('status', 'payment_created')
    .eq('razorpay_order_id', razorpay_order_id)
    .select()
    .single();
  if (error) return fail(res, 400, 'Could not confirm payment');

  await supabase.from('notifications').insert({
    user_id: txn.seller_id,
    type: 'listing_sold',
    title: 'Payment received',
    content: 'Payment is held in escrow. Schedule meetup or delivery next.',
    metadata: { transaction_id: txn.id, listing_id: txn.listing_id }
  });

  ok(res, txn);
}));

router.post('/demo-confirm-payment', authGuard, asyncHandler(async (req, res) => {
  if (!isDemoPaymentEnabled()) return fail(res, 403, 'Demo payment shortcut is disabled');
  const { transaction_id } = req.body;
  const { data: existingTxn } = await supabase
    .from('transactions')
    .select('*')
    .eq('id', transaction_id)
    .eq('buyer_id', req.user.id)
    .maybeSingle();
  if (!existingTxn) return fail(res, 404, 'Transaction not found');
  if (!['pending', 'payment_created'].includes(existingTxn.status)) return fail(res, 400, 'Payment cannot be confirmed now');

  const ids = demoPaymentIds('txn', existingTxn.id);
  const orderId = existingTxn.razorpay_order_id || ids.orderId;
  const { data: txn, error } = await supabase
    .from('transactions')
    .update({
      status: 'escrow_held',
      escrow_status: 'held',
      razorpay_order_id: orderId,
      razorpay_payment_id: ids.paymentId
    })
    .eq('id', existingTxn.id)
    .eq('buyer_id', req.user.id)
    .in('status', ['pending', 'payment_created'])
    .select()
    .single();
  if (error || !txn) return fail(res, 400, 'Could not confirm demo payment');

  await supabase.from('notifications').insert({
    user_id: txn.seller_id,
    type: 'listing_sold',
    title: 'Payment received',
    content: 'Payment is held in escrow. Schedule meetup or delivery next.',
    metadata: { transaction_id: txn.id, listing_id: txn.listing_id, demo_payment: true }
  });

  ok(res, txn);
}));

router.put('/:id/delivery-type', authGuard, asyncHandler(async (req, res) => {
  const { delivery_type } = req.body;

  const [{ data: txn }, { data: existingMeetup }] = await Promise.all([
    supabase.from('transactions').select('*').eq('id', req.params.id).maybeSingle(),
    supabase.from('meetups').select('id, status').eq('transaction_id', req.params.id).maybeSingle()
  ]);
  if (!txn) return fail(res, 404, 'Transaction not found');
  if (txn.seller_id !== req.user.id) return fail(res, 403, 'Only seller can set delivery');
  const deliveryError = fulfillmentChangeError({ transaction: txn, existingMeetup, nextDeliveryType: delivery_type });
  if (deliveryError) return fail(res, deliveryError === 'Invalid delivery type' ? 400 : 409, deliveryError);

  const { data, error } = await supabase
    .from('transactions')
    .update({ delivery_type })
    .eq('id', txn.id)
    .select()
    .single();
  if (error) return fail(res, 400, 'Could not update delivery type');
  ok(res, data);
}));

router.put('/:id/delivery-address', authGuard, asyncHandler(async (req, res) => {
  const { data: txn } = await supabase.from('transactions').select('*').eq('id', req.params.id).maybeSingle();
  if (!txn) return fail(res, 404, 'Transaction not found');
  if (txn.buyer_id !== req.user.id) return fail(res, 403, 'Only buyer can add delivery address');
  if (txn.status !== 'escrow_held') return fail(res, 400, 'Payment must be held before adding delivery details');
  if (txn.delivery_type !== 'delivery') return fail(res, 400, 'Seller must choose delivery first');
  if (txn.delivery_awb) return fail(res, 400, 'Delivery address is locked after shipment is created');

  const { cleaned, missing, invalid } = cleanDeliveryAddress(req.body.delivery_address || req.body);
  if (missing.length) return fail(res, 400, `Missing delivery fields: ${missing.join(', ')}`);
  if (invalid.length) return fail(res, 400, `Invalid delivery fields: ${invalid.join(', ')}`);

  const { data, error } = await supabase
    .from('transactions')
    .update({ delivery_address: cleaned })
    .eq('id', txn.id)
    .select()
    .single();
  if (error) return fail(res, 400, 'Could not save delivery address');

  await supabase.from('notifications').insert({
    user_id: txn.seller_id,
    type: 'delivery_update',
    title: 'Delivery address added',
    content: 'Buyer added shipping details. You can create the shipment now.',
    metadata: { transaction_id: txn.id, listing_id: txn.listing_id }
  });

  ok(res, data);
}));

router.put('/:id/confirm-handoff', authGuard, asyncHandler(async (req, res) => {
  const { data: txn } = await supabase.from('transactions').select('*, listing:listings(category)').eq('id', req.params.id).maybeSingle();
  const handoffError = manualHandoffError({ transaction: txn, isAdmin: req.profile?.role === 'admin' });
  if (handoffError) {
    if (handoffError === 'Transaction not found') return fail(res, 404, handoffError);
    if (handoffError === 'Only admin can manually confirm handoff') return fail(res, 403, handoffError);
    return fail(res, 400, handoffError);
  }

  const returnWindowEnd = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from('transactions')
    .update({
      status: 'return_window_open',
      escrow_status: 'release_pending',
      return_window_end: returnWindowEnd
    })
    .eq('id', txn.id)
    .select()
    .single();
  if (error) return fail(res, 400, 'Could not confirm handoff');

  await applyHandoffSideEffects(txn);
  ok(res, data);
}));

router.put('/:id/confirm-delivery', authGuard, asyncHandler(async (req, res) => {
  const { data: txn } = await supabase.from('transactions').select('*, listing:listings(category)').eq('id', req.params.id).maybeSingle();
  if (!txn) return fail(res, 404, 'Transaction not found');
  if (txn.buyer_id !== req.user.id && req.profile?.role !== 'admin') return fail(res, 403, 'Only buyer can confirm delivery');
  if (txn.delivery_type !== 'delivery') return fail(res, 400, 'This transaction is not using delivery');
  if (!txn.delivery_awb) return fail(res, 400, 'Shipment has not been created yet');
  if (txn.status !== 'in_transit') return fail(res, 400, 'Delivery cannot be confirmed until the shipment is in transit');

  const returnWindowEnd = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from('transactions')
    .update({
      status: 'return_window_open',
      escrow_status: 'release_pending',
      return_window_end: returnWindowEnd,
      delivery_status: 'delivered'
    })
    .eq('id', txn.id)
    .select()
    .single();
  if (error) return fail(res, 400, 'Could not confirm delivery');

  await applyHandoffSideEffects(txn);
  ok(res, data);
}));

router.put('/:id/cancel', authGuard, asyncHandler(async (req, res) => {
  const [{ data: txn }, { data: existingMeetup }] = await Promise.all([
    supabase.from('transactions').select('*').eq('id', req.params.id).maybeSingle(),
    supabase.from('meetups').select('id, status').eq('transaction_id', req.params.id).maybeSingle()
  ]);
  if (!txn) return fail(res, 404, 'Transaction not found');
  const isBuyer = txn.buyer_id === req.user.id;
  const isSeller = txn.seller_id === req.user.id;
  const isAdmin = req.profile?.role === 'admin';
  const unpaid = ['pending', 'payment_created'].includes(txn.status);
  const beforeHandoff = (
    txn.status === 'escrow_held'
    && !txn.delivery_awb
    && (!existingMeetup || ['scheduled', 'active'].includes(existingMeetup.status))
  );
  if (!isBuyer && !isAdmin && !(isSeller && (unpaid || beforeHandoff))) {
    return fail(res, 403, unpaid || beforeHandoff ? 'Only buyer, seller, or admin can cancel before handoff' : 'Only buyer can cancel after fulfillment starts');
  }
  if (!['pending', 'payment_created', 'escrow_held'].includes(txn.status)) return fail(res, 400, 'Cannot cancel at this stage');

  let refundUpdate = {};
  if (txn.escrow_status === 'held') {
    try {
      ({ update: refundUpdate } = await refundEscrowForTransaction({
        transaction: txn,
        reason: 'transaction_cancelled'
      }));
    } catch (error) {
      return fail(res, error.status || 400, error.message || 'Could not refund payment', error.code);
    }
  }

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
  if (existingMeetup && ['scheduled', 'active'].includes(existingMeetup.status)) {
    await supabase.from('meetups').delete().eq('id', existingMeetup.id);
  }
  const recipientId = isBuyer ? txn.seller_id : txn.buyer_id;
  await supabase.from('notifications').insert({
    user_id: recipientId,
    type: 'delivery_update',
    title: unpaid ? 'Checkout cancelled' : 'Order cancelled',
    content: unpaid
      ? 'The unpaid reservation was cancelled and the listing is available again.'
      : 'The order was cancelled and escrow has been refunded.',
    metadata: { transaction_id: txn.id, listing_id: txn.listing_id }
  });
  ok(res, { cancelled: true });
}));

export default router;
