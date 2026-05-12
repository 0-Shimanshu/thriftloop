export const isPriceDrop = (previousPrice, nextPrice) => {
  const previous = Number(previousPrice);
  const next = Number(nextPrice);
  return Number.isFinite(previous) && Number.isFinite(next) && next > 0 && next < previous;
};

export const buildWishlistPriceDropNotification = ({ userId, listing, previousPrice, nextPrice }) => ({
  user_id: userId,
  type: 'wishlist_match',
  title: 'Saved item price dropped',
  content: `${listing.title} dropped from Rs ${Number(previousPrice).toLocaleString()} to Rs ${Number(nextPrice).toLocaleString()}.`,
  metadata: {
    listing_id: listing.id,
    previous_price: Number(previousPrice),
    new_price: Number(nextPrice)
  }
});
