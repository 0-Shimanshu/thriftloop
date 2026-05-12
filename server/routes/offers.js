import express from 'express';
import { authGuard } from '../middleware/authGuard.js';
import { supabase } from '../services/supabase.js';
import {
  expiresAtIso,
  finalOfferAmount,
  isOfferExpired,
  offerDisplayStatus,
  shouldReleaseAcceptedOfferReservation,
  shouldExpireOffer,
  validateOfferAcceptance,
  validateOfferCounter
} from '../utils/offerPricing.js';
import { asyncHandler, fail, ok } from '../utils/http.js';

const router = express.Router();
const EXPIRABLE_STATUSES = ['pending', 'countered', 'accepted'];

const withDisplayStatus = (offer) => ({
  ...offer,
  display_status: offerDisplayStatus(offer)
});

const releaseExpiredReservation = async (offer) => {
  if (offer?.status !== 'accepted') return;
  await supabase
    .from('listings')
    .update({ status: 'active', reserved_for: null, reserved_until: null })
    .eq('id', offer.listing_id)
    .eq('reserved_for', offer.buyer_id)
    .eq('status', 'reserved');
};

const expireOffer = async (offer) => {
  if (!shouldExpireOffer(offer)) return withDisplayStatus(offer);
  await supabase
    .from('offers')
    .update({ status: 'expired' })
    .eq('id', offer.id)
    .in('status', EXPIRABLE_STATUSES);
  await releaseExpiredReservation(offer);
  return withDisplayStatus({ ...offer, status: 'expired' });
};

const expireOffers = async (offers = []) => {
  const expired = offers.filter((offer) => shouldExpireOffer(offer));
  if (expired.length) {
    await supabase
      .from('offers')
      .update({ status: 'expired' })
      .in('id', expired.map((offer) => offer.id))
      .in('status', EXPIRABLE_STATUSES);
    await Promise.all(expired.map(releaseExpiredReservation));
  }
  return offers.map((offer) => withDisplayStatus(
    shouldExpireOffer(offer) ? { ...offer, status: 'expired' } : offer
  ));
};

router.get('/me', authGuard, asyncHandler(async (req, res) => {
  const role = req.query.role === 'seller' ? 'seller_id' : 'buyer_id';
  const { data, error } = await supabase
    .from('offers')
    .select('*, listing:listings(id, title, images, price, status), buyer:users!buyer_id(id, name, avatar_url), seller:users!seller_id(id, name, avatar_url)')
    .eq(role, req.user.id)
    .order('created_at', { ascending: false });
  if (error) return fail(res, 400, 'Could not load offers');
  ok(res, await expireOffers(data || []));
}));

router.get('/checkout/:listingId', authGuard, asyncHandler(async (req, res) => {
  const { data, error } = await supabase
    .from('offers')
    .select('*, listing:listings(id, title, images, price, status, reserved_for)')
    .eq('listing_id', req.params.listingId)
    .eq('buyer_id', req.user.id)
    .eq('status', 'accepted')
    .order('accepted_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return fail(res, 400, 'Could not load accepted offer');
  if (!data) return ok(res, null);
  if (isOfferExpired(data)) {
    await expireOffer(data);
    return ok(res, null);
  }
  ok(res, { ...withDisplayStatus(data), checkout_amount: finalOfferAmount(data) });
}));

router.post('/', authGuard, asyncHandler(async (req, res) => {
  const { listing_id, amount } = req.body;
  if (!listing_id || !amount) return fail(res, 400, 'listing_id and amount are required');

  const { data: listing } = await supabase.from('listings').select('*').eq('id', listing_id).maybeSingle();
  if (!listing) return fail(res, 404, 'Listing not found');
  if (listing.seller_id === req.user.id) return fail(res, 400, 'You cannot offer on your own listing');
  if (listing.status !== 'active') return fail(res, 400, 'Listing is not available');
  if (Number(amount) <= 0) return fail(res, 400, 'Offer amount must be positive');

  const { data, error } = await supabase
    .from('offers')
    .insert({
      listing_id,
      buyer_id: req.user.id,
      seller_id: listing.seller_id,
      amount: Number(amount),
      status: 'pending'
    })
    .select()
    .single();
  if (error) return fail(res, 400, 'Could not create offer');

  await supabase.from('notifications').insert({
    user_id: listing.seller_id,
    type: 'offer_received',
    title: 'New offer received',
    content: `${req.profile?.name || 'A buyer'} offered Rs ${Number(amount).toLocaleString()} for ${listing.title}.`,
    metadata: { offer_id: data.id, listing_id }
  });
  ok(res, data, 201);
}));

router.put('/:id/counter', authGuard, asyncHandler(async (req, res) => {
  const { counter_amount } = req.body;
  const { data: offer } = await supabase.from('offers').select('*').eq('id', req.params.id).maybeSingle();
  if (!offer) return fail(res, 404, 'Offer not found');
  const counter = validateOfferCounter({ offer, userId: req.user.id, counterAmount: counter_amount });
  if (!counter.ok) {
    await expireOffer(offer);
    return fail(res, counter.message === 'Only seller can counter' ? 403 : 400, counter.message);
  }

  const { data, error } = await supabase
    .from('offers')
    .update({
      status: 'countered',
      counter_amount: counter.amount,
      expires_at: expiresAtIso(48)
    })
    .eq('id', offer.id)
    .select()
    .single();
  if (error) return fail(res, 400, 'Could not counter offer');

  await supabase.from('notifications').insert({
    user_id: offer.buyer_id,
    type: 'offer_received',
    title: 'Counter offer received',
    content: `Seller countered at Rs ${counter.amount.toLocaleString()}.`,
    metadata: { offer_id: offer.id, listing_id: offer.listing_id }
  });
  ok(res, data);
}));

router.put('/:id/accept', authGuard, asyncHandler(async (req, res) => {
  const { data: offer } = await supabase.from('offers').select('*').eq('id', req.params.id).maybeSingle();
  if (!offer) return fail(res, 404, 'Offer not found');
  const acceptance = validateOfferAcceptance({ offer, userId: req.user.id });
  if (!acceptance.ok) {
    if (isOfferExpired(offer)) await expireOffer(offer);
    return fail(res, 400, acceptance.message);
  }

  const { data: listing } = await supabase
    .from('listings')
    .select('id, status, reserved_for')
    .eq('id', offer.listing_id)
    .maybeSingle();
  if (!listing) return fail(res, 404, 'Listing not found');
  if (listing.status !== 'active' && !(listing.status === 'reserved' && listing.reserved_for === offer.buyer_id)) {
    return fail(res, 400, 'Listing is not available for this offer');
  }

  const checkoutDeadline = expiresAtIso(24);
  const { data, error } = await supabase
    .from('offers')
    .update({ status: 'accepted', accepted_at: new Date().toISOString(), expires_at: checkoutDeadline })
    .eq('id', offer.id)
    .select()
    .single();
  if (error) return fail(res, 400, 'Could not accept offer');

  await supabase
    .from('listings')
    .update({ status: 'reserved', reserved_for: offer.buyer_id, reserved_until: checkoutDeadline })
    .eq('id', offer.listing_id);

  await supabase.from('notifications').insert([
    {
      user_id: offer.buyer_id,
      type: 'offer_accepted',
      title: 'Offer accepted',
      content: `Offer accepted at Rs ${acceptance.amount.toLocaleString()}. Checkout within 24 hours.`,
      metadata: { offer_id: offer.id, listing_id: offer.listing_id }
    },
    {
      user_id: offer.seller_id,
      type: 'offer_accepted',
      title: 'Offer accepted',
      content: `Accepted offer amount is Rs ${acceptance.amount.toLocaleString()}.`,
      metadata: { offer_id: offer.id, listing_id: offer.listing_id }
    }
  ]);
  ok(res, { ...data, checkout_amount: acceptance.amount });
}));

router.put('/:id/decline', authGuard, asyncHandler(async (req, res) => {
  const { data: offer } = await supabase.from('offers').select('*').eq('id', req.params.id).maybeSingle();
  if (!offer) return fail(res, 404, 'Offer not found');
  if (offer.seller_id !== req.user.id && offer.buyer_id !== req.user.id) return fail(res, 403, 'Forbidden');

  const { data, error } = await supabase.from('offers').update({ status: 'declined' }).eq('id', offer.id).select().single();
  if (error) return fail(res, 400, 'Could not decline offer');

  if (shouldReleaseAcceptedOfferReservation(offer)) {
    await releaseExpiredReservation(offer);
  }

  const notifyUser = offer.seller_id === req.user.id ? offer.buyer_id : offer.seller_id;
  await supabase.from('notifications').insert({
    user_id: notifyUser,
    type: 'offer_declined',
    title: 'Offer declined',
    content: 'An offer was declined.',
    metadata: { offer_id: offer.id, listing_id: offer.listing_id }
  });
  ok(res, data);
}));

export default router;
