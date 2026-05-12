import test from 'node:test';
import assert from 'node:assert/strict';
import { wishlistRowsToListings } from '../../client/src/utils/wishlistView.js';

test('wishlist rows are converted into saved listing cards', () => {
  const listings = wishlistRowsToListings([
    { id: 'wish-1', created_at: '2026-05-18T10:00:00Z', listing: { id: 'listing-1', title: 'Jacket' } },
    { id: 'wish-2', created_at: '2026-05-18T11:00:00Z', listing: null }
  ]);

  assert.deepEqual(listings, [{
    id: 'listing-1',
    title: 'Jacket',
    saved: true,
    wishlist_id: 'wish-1',
    saved_at: '2026-05-18T10:00:00Z'
  }]);
});

