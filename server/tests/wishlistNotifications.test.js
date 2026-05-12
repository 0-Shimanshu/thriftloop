import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWishlistPriceDropNotification, isPriceDrop } from '../utils/wishlistNotifications.js';

test('price drop detection only fires for lower positive prices', () => {
  assert.equal(isPriceDrop(1000, 900), true);
  assert.equal(isPriceDrop(1000, 1000), false);
  assert.equal(isPriceDrop(1000, 1200), false);
  assert.equal(isPriceDrop(1000, 0), false);
});

test('wishlist price-drop notification carries listing and price metadata', () => {
  const notification = buildWishlistPriceDropNotification({
    userId: 'buyer-1',
    listing: { id: 'listing-1', title: 'Denim jacket' },
    previousPrice: 1200,
    nextPrice: 950
  });

  assert.equal(notification.type, 'wishlist_match');
  assert.equal(notification.user_id, 'buyer-1');
  assert.deepEqual(notification.metadata, {
    listing_id: 'listing-1',
    previous_price: 1200,
    new_price: 950
  });
});
