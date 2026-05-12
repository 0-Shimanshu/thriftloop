export const finalOfferAmount = (offer) => {
  const amount = offer?.counter_amount ?? offer?.amount;
  return Number(amount);
};

const EXPIRABLE_OFFER_STATUSES = new Set(['pending', 'countered', 'accepted']);

export const expiresAtIso = (hours, now = new Date()) => (
  new Date(now.getTime() + hours * 60 * 60 * 1000).toISOString()
);

export const effectiveListingPrice = (listing, now = new Date()) => {
  if (
    listing?.flash_sale_price &&
    listing?.flash_sale_end &&
    new Date(listing.flash_sale_end).getTime() > now.getTime()
  ) {
    return Number(listing.flash_sale_price);
  }
  return Number(listing?.price || 0);
};

export const isOfferExpired = (offer, now = new Date()) => {
  if (!offer?.expires_at) return false;
  const expiry = new Date(offer.expires_at).getTime();
  const current = now instanceof Date ? now.getTime() : new Date(now).getTime();
  return Number.isFinite(expiry) && Number.isFinite(current) && expiry <= current;
};

export const shouldExpireOffer = (offer, now = new Date()) => (
  EXPIRABLE_OFFER_STATUSES.has(offer?.status) && isOfferExpired(offer, now)
);

export const offerDisplayStatus = (offer, now = new Date()) => {
  if (!offer?.status) return 'unknown';
  return shouldExpireOffer(offer, now) ? 'expired' : offer.status;
};

export const shouldReleaseAcceptedOfferReservation = (offer) => offer?.status === 'accepted';

export const validateOfferAcceptance = ({ offer, userId, now = new Date() }) => {
  if (!offer) return { ok: false, message: 'Offer not found' };
  if (isOfferExpired(offer, now)) return { ok: false, message: 'Offer has expired' };
  if (offer.status === 'pending' && offer.seller_id !== userId) {
    return { ok: false, message: 'Only the seller can accept this offer' };
  }
  if (offer.status === 'countered' && offer.buyer_id !== userId) {
    return { ok: false, message: 'Only the buyer can accept this counter offer' };
  }
  if (!['pending', 'countered'].includes(offer.status)) {
    return { ok: false, message: 'Offer cannot be accepted' };
  }
  const amount = finalOfferAmount(offer);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, message: 'Accepted offer amount is invalid' };
  }
  return { ok: true, amount };
};

export const validateOfferCounter = ({ offer, userId, counterAmount, now = new Date() }) => {
  if (!offer) return { ok: false, message: 'Offer not found' };
  if (isOfferExpired(offer, now)) return { ok: false, message: 'Offer has expired' };
  if (offer.seller_id !== userId) return { ok: false, message: 'Only seller can counter' };
  if (offer.status !== 'pending') return { ok: false, message: 'Only pending offers can be countered' };
  const amount = Number(counterAmount);
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, message: 'counter_amount must be positive' };
  return { ok: true, amount };
};

export const validateOfferCheckout = ({ listing, offer, buyerId, type = 'buy', now = new Date() }) => {
  if (!offer) return { ok: false, message: 'Accepted offer not found' };
  if (type !== 'buy') return { ok: false, message: 'Offers can only be used for buy transactions' };
  if (offer.status !== 'accepted') return { ok: false, message: 'Offer must be accepted before checkout' };
  if (offer.listing_id !== listing?.id) return { ok: false, message: 'Offer does not belong to this listing' };
  if (offer.buyer_id !== buyerId) return { ok: false, message: 'Offer does not belong to this buyer' };
  if (offer.seller_id !== listing?.seller_id) return { ok: false, message: 'Offer seller does not match listing seller' };
  if (isOfferExpired(offer, now)) return { ok: false, message: 'Accepted offer has expired' };

  const listingAvailable = listing.status === 'active' || (
    listing.status === 'reserved' && listing.reserved_for === buyerId
  );
  if (!listingAvailable) return { ok: false, message: 'Listing is not available for this offer' };

  const amount = finalOfferAmount(offer);
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, message: 'Accepted offer amount is invalid' };
  return { ok: true, amount };
};
