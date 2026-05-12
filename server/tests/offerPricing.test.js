import test from 'node:test';
import assert from 'node:assert/strict';
import {
  effectiveListingPrice,
  expiresAtIso,
  finalOfferAmount,
  offerDisplayStatus,
  shouldReleaseAcceptedOfferReservation,
  shouldExpireOffer,
  validateOfferAcceptance,
  validateOfferCounter,
  validateOfferCheckout
} from '../utils/offerPricing.js';

const now = new Date('2026-05-13T10:00:00.000Z');

test('uses counter amount as the final accepted offer amount', () => {
  assert.equal(finalOfferAmount({ amount: 800, counter_amount: 950 }), 950);
  assert.equal(finalOfferAmount({ amount: 800, counter_amount: null }), 800);
});

test('acceptance roles follow offer state', () => {
  const pending = {
    status: 'pending',
    buyer_id: 'buyer-1',
    seller_id: 'seller-1',
    amount: 700,
    expires_at: '2026-05-14T10:00:00.000Z'
  };
  assert.equal(validateOfferAcceptance({ offer: pending, userId: 'seller-1', now }).ok, true);
  assert.equal(validateOfferAcceptance({ offer: pending, userId: 'buyer-1', now }).ok, false);

  const countered = { ...pending, status: 'countered', counter_amount: 760 };
  assert.equal(validateOfferAcceptance({ offer: countered, userId: 'buyer-1', now }).ok, true);
  assert.equal(validateOfferAcceptance({ offer: countered, userId: 'seller-1', now }).ok, false);
});

test('seller can counter only pending offers once', () => {
  const now = new Date('2026-01-01T10:00:00Z');
  const pending = {
    status: 'pending',
    seller_id: 'seller-1',
    buyer_id: 'buyer-1',
    amount: 700,
    expires_at: '2026-01-02T10:00:00Z'
  };
  assert.deepEqual(validateOfferCounter({ offer: pending, userId: 'seller-1', counterAmount: 850, now }), { ok: true, amount: 850 });
  assert.equal(validateOfferCounter({ offer: pending, userId: 'buyer-1', counterAmount: 850, now }).message, 'Only seller can counter');
  assert.equal(validateOfferCounter({ offer: { ...pending, status: 'countered' }, userId: 'seller-1', counterAmount: 900, now }).message, 'Only pending offers can be countered');
  assert.equal(validateOfferCounter({ offer: pending, userId: 'seller-1', counterAmount: 0, now }).message, 'counter_amount must be positive');
});

test('accepted offer checkout validates buyer, listing, status, and amount', () => {
  const listing = {
    id: 'listing-1',
    seller_id: 'seller-1',
    status: 'reserved',
    reserved_for: 'buyer-1',
    price: 1000
  };
  const offer = {
    id: 'offer-1',
    listing_id: 'listing-1',
    buyer_id: 'buyer-1',
    seller_id: 'seller-1',
    status: 'accepted',
    amount: 700,
    counter_amount: 760,
    expires_at: '2026-05-14T10:00:00.000Z'
  };

  const checkout = validateOfferCheckout({ listing, offer, buyerId: 'buyer-1', type: 'buy', now });
  assert.equal(checkout.ok, true);
  assert.equal(checkout.amount, 760);

  const wrongBuyer = validateOfferCheckout({ listing, offer, buyerId: 'buyer-2', type: 'buy', now });
  assert.equal(wrongBuyer.ok, false);
});

test('offer expiry helpers close only active negotiation states', () => {
  const expiredPending = {
    status: 'pending',
    expires_at: '2026-05-13T09:59:00.000Z'
  };
  const expiredAccepted = { ...expiredPending, status: 'accepted' };
  const declined = { ...expiredPending, status: 'declined' };

  assert.equal(shouldExpireOffer(expiredPending, now), true);
  assert.equal(shouldExpireOffer(expiredAccepted, now), true);
  assert.equal(shouldExpireOffer(declined, now), false);
  assert.equal(offerDisplayStatus(expiredPending, now), 'expired');
  assert.equal(offerDisplayStatus(declined, now), 'declined');
});

test('accepted offer decline releases listing reservation', () => {
  assert.equal(shouldReleaseAcceptedOfferReservation({ status: 'accepted' }), true);
  assert.equal(shouldReleaseAcceptedOfferReservation({ status: 'pending' }), false);
  assert.equal(shouldReleaseAcceptedOfferReservation({ status: 'countered' }), false);
  assert.equal(shouldReleaseAcceptedOfferReservation(null), false);
});

test('expiresAtIso returns a deterministic future ISO timestamp', () => {
  assert.equal(expiresAtIso(48, now), '2026-05-15T10:00:00.000Z');
  assert.equal(expiresAtIso(24, now), '2026-05-14T10:00:00.000Z');
});

test('flash sale price is used only while active', () => {
  const listing = {
    price: 1200,
    flash_sale_price: 900,
    flash_sale_end: '2026-05-13T11:00:00.000Z'
  };
  assert.equal(effectiveListingPrice(listing, now), 900);
  assert.equal(effectiveListingPrice({ ...listing, flash_sale_end: '2026-05-13T09:00:00.000Z' }, now), 1200);
});
