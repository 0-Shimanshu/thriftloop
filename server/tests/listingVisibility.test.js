import test from 'node:test';
import assert from 'node:assert/strict';
import { canViewListingDetail } from '../utils/listingVisibility.js';

test('active listings are public but delisted listings are owner or admin only', () => {
  const active = { status: 'active', seller_id: 'seller-1' };
  const delisted = { status: 'delisted', seller_id: 'seller-1' };

  assert.equal(canViewListingDetail({ listing: active }), true);
  assert.equal(canViewListingDetail({ listing: delisted, userId: 'buyer-1', role: 'user' }), false);
  assert.equal(canViewListingDetail({ listing: delisted, userId: 'seller-1', role: 'user' }), true);
  assert.equal(canViewListingDetail({ listing: delisted, userId: 'admin-1', role: 'admin' }), true);
});
