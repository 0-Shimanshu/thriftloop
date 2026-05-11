export const canViewListingDetail = ({ listing, userId, role }) => {
  if (!listing) return false;
  if (listing.status === 'active') return true;
  if (listing.seller_id && listing.seller_id === userId) return true;
  return role === 'admin';
};
