export const wishlistRowsToListings = (rows = []) => rows
  .map((row) => row?.listing && ({
    ...row.listing,
    saved: true,
    wishlist_id: row.id,
    saved_at: row.created_at
  }))
  .filter(Boolean);

