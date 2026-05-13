export const allSwapPaymentsPaid = (payments = []) => (
  payments.length >= 2 && payments.every((payment) => payment.status === 'paid')
);

export const shouldCreateSwapTransaction = ({ payments = [], transactionId = null } = {}) => (
  allSwapPaymentsPaid(payments) && !transactionId
);

export const isSwapListingAvailable = (listing = {}) => (
  Boolean(listing)
  && listing.status === 'active'
  && Array.isArray(listing.available_for)
  && listing.available_for.includes('swap')
);

export const swapAvailabilityError = ({ listingA, listingB } = {}) => {
  if (!isSwapListingAvailable(listingA)) return 'Your swap item is no longer active for swaps';
  if (!isSwapListingAvailable(listingB)) return 'The requested item is no longer active for swaps';
  return null;
};
