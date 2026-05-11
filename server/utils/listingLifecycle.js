export const LOCKED_LISTING_STATUSES = ['reserved', 'sold', 'rented'];
export const SWAP_STATUSES_CANCELLED_BY_DELIST = ['pending'];
export const SWAP_STATUSES_BLOCKING_DELIST = ['matched', 'payment_pending', 'escrow_held', 'disputed'];

export const canDelistListing = (status) => status === 'active';

export const canRelistListing = (status) => status === 'delisted';

export const canRemoveListing = (status) => !LOCKED_LISTING_STATUSES.includes(status);

export const shouldCancelSwapOnDelist = (status) => SWAP_STATUSES_CANCELLED_BY_DELIST.includes(status);

export const shouldBlockDelistForSwap = (status) => SWAP_STATUSES_BLOCKING_DELIST.includes(status);
