import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LISTING_VIEW_THROTTLE_MS,
  normalizeRecentlyViewedIds,
  nextRecentlyViewedIds,
  RECENTLY_VIEWED_LIMIT,
  shouldPostListingView
} from '../../client/src/utils/recentlyViewed.js';

test('recently viewed ids are parsed deduped and capped', () => {
  const ids = Array.from({ length: RECENTLY_VIEWED_LIMIT + 3 }, (_, index) => `listing-${index}`);
  const result = normalizeRecentlyViewedIds(JSON.stringify(['', 'listing-1', 'listing-1', ...ids]));

  assert.equal(result[0], 'listing-1');
  assert.equal(result.length, RECENTLY_VIEWED_LIMIT);
  assert.equal(new Set(result).size, result.length);
});

test('next recently viewed ids move current listing to the front', () => {
  assert.deepEqual(
    nextRecentlyViewedIds(['listing-1', 'listing-2', 'listing-3'], 'listing-2'),
    ['listing-2', 'listing-1', 'listing-3']
  );
});

test('listing view post throttle blocks duplicate detail mounts', () => {
  const id = `listing-${Date.now()}`;

  assert.equal(shouldPostListingView(id, 1000), true);
  assert.equal(shouldPostListingView(id, 1200), false);
  assert.equal(shouldPostListingView(id, 1000 + LISTING_VIEW_THROTTLE_MS + 1), true);
});
