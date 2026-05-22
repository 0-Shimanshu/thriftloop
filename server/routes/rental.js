import express from 'express';
import { authGuard } from '../middleware/authGuard.js';
import { createPaymentOrder, verifyPayment } from '../services/razorpay.js';
import { supabase } from '../services/supabase.js';
import { demoPaymentIds, isDemoPaymentEnabled } from '../utils/demoPayment.js';
import { asyncHandler, fail, ok } from '../utils/http.js';
import { paymentConfirmationError } from '../utils/paymentConfirmation.js';
import { refundEscrowForTransaction } from '../utils/refunds.js';
import { validateRentalDates } from '../utils/rentalDates.js';
import {
  normalizeRentalReturnDecision,
  rentalReturnProcessingError,
  rentalReturnSubmissionError
} from '../utils/rentalReturnPolicy.js';
import { logSustainability } from '../utils/sustainability.js';
import { recalculateTrustScores } from '../utils/trustScore.js';

const router = express.Router();

const signReturnPhoto = async (value) => {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  const { data, error } = await supabase.storage.from('dispute-evidence').createSignedUrl(value, 60 * 60 * 24);
  if (error) return value;
  return data?.signedUrl || value;
};

const hydrateRental = async (rental) => {
  if (!rental) return rental;
  const signed = await Promise.all((rental.return_photos || []).map(signReturnPhoto));
  return {
    ...rental,
    return_photo_urls: signed.filter(Boolean)
  };
};

router.get('/me', authGuard, asyncHandler(async (req, res) => {
  const role = req.query.role === 'owner' ? 'owner_id' : 'renter_id';
  const { data, error } = await supabase
    .from('rentals')
    .select('*, listing:listings(id, title, images, price, rental_price_per_day, rental_deposit), transaction:transactions(*)')
    .eq(role, req.user.id)
    .order('created_at', { ascending: false });
  if (error) return fail(res, 400, 'Could not load rentals');
  ok(res, data || []);
}));

router.get('/transaction/:transactionId', authGuard, asyncHandler(async (req, res) => {
  const { data, error } = await supabase
    .from('rentals')
    .select('*, listing:listings(*), transaction:transactions(*)')
    .eq('transaction_id', req.params.transactionId)
    .maybeSingle();
  if (error || !data) return fail(res, 404, 'Rental not found');
  if (data.renter_id !== req.user.id && data.owner_id !== req.user.id && req.profile?.role !== 'admin') {
    return fail(res, 403, 'Not part of this rental');
  }
  ok(res, await hydrateRental(data));
}));

router.get('/:id', authGuard, asyncHandler(async (req, res) => {
  const { data, error } = await supabase
    .from('rentals')
    .select('*, listing:listings(*), transaction:transactions(*)')
    .eq('id', req.params.id)
    .maybeSingle();
  if (error || !data) return fail(res, 404, 'Rental not found');
  if (data.renter_id !== req.user.id && data.owner_id !== req.user.id && req.profile?.role !== 'admin') {
    return fail(res, 403, 'Not part of this rental');
  }
  ok(res, await hydrateRental(data));
}));

router.post('/', authGuard, asyncHandler(async (req, res) => {
  const { listing_id, start_date, end_date, delivery_type = 'meetup' } = req.body;
  if (!listing_id || !start_date || !end_date) return fail(res, 400, 'listing_id, start_date and end_date are required');
  const rentalDates = validateRentalDates({ startDate: start_date, endDate: end_date });
  if (!rentalDates.ok) return fail(res, 400, rentalDates.message);
  const duration = rentalDates.days;

  const { data: listing } = await supabase.from('listings').select('*').eq('id', listing_id).maybeSingle();
  if (!listing) return fail(res, 404, 'Listing not found');
  if (listing.seller_id === req.user.id) return fail(res, 400, 'You cannot rent your own item');
  if (listing.status !== 'active') return fail(res, 400, 'Listing is not available');
  if (!listing.available_for?.includes('rental')) return fail(res, 400, 'Listing is not available for rental');
  if (!listing.rental_price_per_day || !listing.rental_deposit) return fail(res, 400, 'Rental pricing is missing');

  const { data: overlapping } = await supabase
    .from('rentals')
    .select('id')
    .eq('listing_id', listing_id)
    .in('status', ['requested', 'approved', 'booked', 'active'])
    .lt('start_date', end_date)
    .gt('end_date', start_date)
    .limit(1);
  if (overlapping?.length) return fail(res, 409, 'Item is already rented for these dates');

  const rentAmount = duration * Number(listing.rental_price_per_day);
  const deposit = Number(listing.rental_deposit);
  const total = rentAmount + deposit;

  const { data: txn, error: txnError } = await supabase
    .from('transactions')
    .insert({
      buyer_id: req.user.id,
      seller_id: listing.seller_id,
      listing_id,
      type: 'rental',
      status: 'pending',
      escrow_status: 'pending',
      amount: total,
      delivery_type
    })
    .select()
    .single();
  if (txnError) return fail(res, 400, 'Could not start rental transaction');

  const { data: rental, error } = await supabase
    .from('rentals')
    .insert({
      transaction_id: txn.id,
      listing_id,
      renter_id: req.user.id,
      owner_id: listing.seller_id,
      start_date,
      end_date,
      rent_amount: rentAmount,
      deposit,
      status: 'requested'
    })
    .select()
    .single();
  if (error) {
    await supabase.from('transactions').delete().eq('id', txn.id);
    return fail(res, 400, 'Could not book rental');
  }

  await supabase
    .from('listings')
    .update({ status: 'reserved', reserved_for: req.user.id, reserved_until: new Date(Date.now() + 30 * 60 * 1000).toISOString() })
    .eq('id', listing_id);

  await supabase.from('notifications').insert({
    user_id: listing.seller_id,
    type: 'rental_request',
    title: 'Rental request received',
    content: `A renter requested ${listing.title || 'your item'} from ${start_date} to ${end_date}. Approve before they pay.`,
    metadata: { rental_id: rental.id, transaction_id: txn.id, listing_id }
  });

  ok(res, { rental, transaction: txn }, 201);
}));

router.put('/:id/approve', authGuard, asyncHandler(async (req, res) => {
  const { data: rental } = await supabase
    .from('rentals')
    .select('*, listing:listings(title), transaction:transactions(*)')
    .eq('id', req.params.id)
    .maybeSingle();
  if (!rental) return fail(res, 404, 'Rental not found');
  if (rental.owner_id !== req.user.id && req.profile?.role !== 'admin') return fail(res, 403, 'Only owner can approve this rental');
  if (rental.status !== 'requested') return fail(res, 400, 'Rental request is not waiting for approval');
  if (rental.transaction?.status !== 'pending') return fail(res, 400, 'Rental payment state is no longer pending');

  const { data, error } = await supabase
    .from('rentals')
    .update({ status: 'approved' })
    .eq('id', rental.id)
    .select()
    .single();
  if (error) return fail(res, 400, 'Could not approve rental');

  await supabase.from('notifications').insert({
    user_id: rental.renter_id,
    type: 'rental_approved',
    title: 'Rental approved',
    content: `${rental.listing?.title || 'The item'} is available. Pay rent and deposit to hold it in escrow.`,
    metadata: { rental_id: rental.id, transaction_id: rental.transaction_id, listing_id: rental.listing_id }
  });

  ok(res, data);
}));

router.put('/:id/decline', authGuard, asyncHandler(async (req, res) => {
  const { data: rental } = await supabase
    .from('rentals')
    .select('*, listing:listings(title), transaction:transactions(*)')
    .eq('id', req.params.id)
    .maybeSingle();
  if (!rental) return fail(res, 404, 'Rental not found');
  if (rental.owner_id !== req.user.id && req.profile?.role !== 'admin') return fail(res, 403, 'Only owner can decline this rental');
  if (!['requested', 'approved'].includes(rental.status) || !['pending', 'payment_created'].includes(rental.transaction?.status)) {
    return fail(res, 400, 'Rental cannot be declined at this stage');
  }

  const { data, error } = await supabase
    .from('rentals')
    .update({ status: 'declined' })
    .eq('id', rental.id)
    .select()
    .single();
  if (error) return fail(res, 400, 'Could not decline rental');

  await Promise.all([
    supabase.from('transactions').update({ status: 'cancelled', escrow_status: 'refunded' }).eq('id', rental.transaction_id),
    supabase.from('listings').update({ status: 'active', reserved_for: null, reserved_until: null }).eq('id', rental.listing_id),
    supabase.from('notifications').insert({
      user_id: rental.renter_id,
      type: 'rental_declined',
      title: 'Rental declined',
      content: `${rental.listing?.title || 'The item'} is not available for the requested dates.`,
      metadata: { rental_id: rental.id, transaction_id: rental.transaction_id, listing_id: rental.listing_id }
    })
  ]);

  ok(res, data);
}));

router.post('/payment-order', authGuard, asyncHandler(async (req, res) => {
  const { rental_id } = req.body;
  const { data: rental } = await supabase
    .from('rentals')
    .select('*, transaction:transactions(*)')
    .eq('id', rental_id)
    .eq('renter_id', req.user.id)
    .maybeSingle();
  if (!rental) return fail(res, 404, 'Rental not found');
  if (rental.status === 'requested') return fail(res, 409, 'Seller must approve this rental before payment');
  if (!['approved', 'booked'].includes(rental.status)) return fail(res, 400, 'Rental cannot be paid at this stage');
  if (!['pending', 'payment_created'].includes(rental.transaction.status)) return fail(res, 400, 'Payment cannot be created now');

  const order = await createPaymentOrder(rental.transaction.amount, { rental_id: rental.id, transaction_id: rental.transaction_id });
  await supabase.from('transactions').update({ status: 'payment_created', razorpay_order_id: order.id }).eq('id', rental.transaction_id);
  ok(res, {
    order_id: order.id,
    amount: order.amount,
    currency: order.currency,
    key_id: process.env.RAZORPAY_KEY_ID
  });
}));

router.post('/confirm-payment', authGuard, asyncHandler(async (req, res) => {
  const { rental_id, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return fail(res, 400, 'Razorpay order, payment, and signature are required');
  }

  const { data: rental } = await supabase
    .from('rentals')
    .select('*, transaction:transactions(*)')
    .eq('id', rental_id)
    .eq('renter_id', req.user.id)
    .maybeSingle();
  if (!rental) return fail(res, 404, 'Rental not found');

  const confirmationError = paymentConfirmationError({
    record: rental.transaction,
    orderId: razorpay_order_id
  });
  if (confirmationError) return fail(res, 400, confirmationError);

  if (!verifyPayment({ orderId: razorpay_order_id, paymentId: razorpay_payment_id, signature: razorpay_signature })) {
    return fail(res, 400, 'Payment verification failed');
  }

  const { data: txn, error: transactionError } = await supabase
    .from('transactions')
    .update({
      status: 'escrow_held',
      escrow_status: 'held',
      razorpay_order_id,
      razorpay_payment_id
    })
    .eq('id', rental.transaction_id)
    .eq('status', 'payment_created')
    .eq('razorpay_order_id', razorpay_order_id)
    .select()
    .single();
  if (transactionError || !txn) return fail(res, 400, 'Could not confirm rental payment');

  await Promise.all([
    supabase.from('rentals').update({ status: 'active' }).eq('id', rental.id),
    supabase.from('listings').update({ status: 'rented' }).eq('id', rental.listing_id)
  ]);

  await supabase.from('notifications').insert({
    user_id: rental.owner_id,
    type: 'rental_return_due',
    title: 'Rental paid',
    content: 'Rent and deposit are held in escrow. Coordinate handoff with the renter.',
    metadata: { rental_id: rental.id, transaction_id: rental.transaction_id }
  });

  ok(res, txn);
}));

router.post('/demo-confirm-payment', authGuard, asyncHandler(async (req, res) => {
  if (!isDemoPaymentEnabled()) return fail(res, 403, 'Demo payment shortcut is disabled');
  const { rental_id } = req.body;
  const { data: rental } = await supabase
    .from('rentals')
    .select('*, transaction:transactions(*)')
    .eq('id', rental_id)
    .eq('renter_id', req.user.id)
    .maybeSingle();
  if (!rental) return fail(res, 404, 'Rental not found');
  if (rental.status === 'requested') return fail(res, 409, 'Seller must approve this rental before payment');
  if (!['approved', 'booked'].includes(rental.status)) return fail(res, 400, 'Rental cannot be paid at this stage');
  if (!['pending', 'payment_created'].includes(rental.transaction.status)) return fail(res, 400, 'Payment cannot be confirmed now');

  const ids = demoPaymentIds('rental', rental.id);
  const orderId = rental.transaction.razorpay_order_id || ids.orderId;
  const { data: txn, error: transactionError } = await supabase
    .from('transactions')
    .update({
      status: 'escrow_held',
      escrow_status: 'held',
      razorpay_order_id: orderId,
      razorpay_payment_id: ids.paymentId
    })
    .eq('id', rental.transaction_id)
    .in('status', ['pending', 'payment_created'])
    .select()
    .single();
  if (transactionError || !txn) return fail(res, 400, 'Could not confirm demo rental payment');

  await Promise.all([
    supabase.from('rentals').update({ status: 'active' }).eq('id', rental.id),
    supabase.from('listings').update({ status: 'rented' }).eq('id', rental.listing_id)
  ]);

  await supabase.from('notifications').insert({
    user_id: rental.owner_id,
    type: 'rental_return_due',
    title: 'Rental paid',
    content: 'Rent and deposit are held in escrow. Coordinate handoff with the renter.',
    metadata: { rental_id: rental.id, transaction_id: rental.transaction_id, demo_payment: true }
  });

  ok(res, txn);
}));

router.put('/:id/return', authGuard, asyncHandler(async (req, res) => {
  const { return_photos = [] } = req.body;
  if (!Array.isArray(return_photos) || return_photos.length === 0) return fail(res, 400, 'Return photos are required');

  const { data: rental } = await supabase
    .from('rentals')
    .select('*, listing:listings(category), transaction:transactions(*)')
    .eq('id', req.params.id)
    .maybeSingle();
  if (!rental) return fail(res, 404, 'Rental not found');
  if (rental.renter_id !== req.user.id) return fail(res, 403, 'Only renter can submit return photos');
  const returnError = rentalReturnSubmissionError(rental);
  if (returnError) return fail(res, 400, returnError);

  const { data, error } = await supabase
    .from('rentals')
    .update({ status: 'returned', return_status: 'pending', return_photos })
    .eq('id', rental.id)
    .select()
    .single();
  if (error) return fail(res, 400, 'Could not submit return');
  await supabase.from('notifications').insert({
    user_id: rental.owner_id,
    type: 'rental_return_due',
    title: 'Rental returned',
    content: 'Review the return photos and process the deposit.',
    metadata: { rental_id: rental.id }
  });
  ok(res, data);
}));

router.put('/:id/admin-process', authGuard, asyncHandler(async (req, res) => {
  const { return_status = 'returned_ok', damage_deducted = 0 } = req.body;

  const { data: rental } = await supabase
    .from('rentals')
    .select('*, listing:listings(category), transaction:transactions(*)')
    .eq('id', req.params.id)
    .maybeSingle();
  if (!rental) return fail(res, 404, 'Rental not found');
  if (rental.owner_id !== req.user.id && req.profile?.role !== 'admin') return fail(res, 403, 'Only owner or admin can process return');
  const actorRole = req.profile?.role === 'admin' ? 'admin' : 'owner';
  const processError = rentalReturnProcessingError({ rental, actorRole });
  if (processError) return fail(res, 400, processError);

  const decision = normalizeRentalReturnDecision({
    returnStatus: return_status,
    damageDeducted: damage_deducted,
    deposit: rental.deposit,
    actorRole
  });
  if (!decision.ok) return fail(res, 400, decision.message);

  let refundUpdate = {};
  if (return_status !== 'disputed' && decision.released > 0) {
    try {
      ({ update: refundUpdate } = await refundEscrowForTransaction({
        transaction: rental.transaction,
        amount: decision.released,
        reason: 'rental_deposit_release',
        notes: { rental_id: rental.id }
      }));
    } catch (error) {
      return fail(res, error.status || 400, error.message || 'Could not refund rental deposit', error.code);
    }
  }

  const [{ data }] = await Promise.all([
    supabase
      .from('rentals')
      .update({
        status: decision.rentalStatus,
        return_status,
        damage_deducted: decision.deducted,
        deposit_released: decision.released
      })
      .eq('id', rental.id)
      .select()
      .single(),
    supabase.from('transactions').update({
      status: decision.transactionStatus,
      escrow_status: decision.escrowStatus,
      completed_at: return_status === 'disputed' ? null : new Date().toISOString(),
      ...refundUpdate
    }).eq('id', rental.transaction_id),
    supabase.from('listings').update({ status: decision.listingStatus, reserved_for: null, reserved_until: null }).eq('id', rental.listing_id)
  ]);

  await supabase.from('notifications').insert({
    user_id: rental.renter_id,
    type: 'rental_return_due',
    title: 'Rental return processed',
    content: return_status === 'disputed'
      ? 'Rental return requires admin dispute review before deposit release.'
      : `Deposit released: Rs ${decision.released}. Damage deduction: Rs ${decision.deducted}.`,
    metadata: { rental_id: rental.id }
  });
  if (decision.rentalStatus === 'completed') {
    await logSustainability(rental.transaction_id, rental.listing?.category || 'tops');
    await recalculateTrustScores([rental.renter_id, rental.owner_id]);
  }
  ok(res, data);
}));

export default router;
