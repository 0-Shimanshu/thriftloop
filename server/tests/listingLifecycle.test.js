import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canDelistListing,
  canRelistListing,
  canRemoveListing,
  shouldBlockDelistForSwap,
  shouldCancelSwapOnDelist
} from '../utils/listingLifecycle.js';

test('listing lifecycle keeps delist relist and remove actions distinct', () => {
  assert.equal(canDelistListing('active'), true);
  assert.equal(canDelistListing('delisted'), false);
  assert.equal(canDelistListing('sold'), false);

  assert.equal(canRelistListing('delisted'), true);
  assert.equal(canRelistListing('active'), false);

  assert.equal(canRemoveListing('active'), true);
  assert.equal(canRemoveListing('delisted'), true);
  assert.equal(canRemoveListing('reserved'), false);
  assert.equal(canRemoveListing('sold'), false);
  assert.equal(canRemoveListing('rented'), false);
});

test('delisting cancels only proposal-stage swaps and blocks paid workflows', () => {
  assert.equal(shouldCancelSwapOnDelist('pending'), true);
  assert.equal(shouldCancelSwapOnDelist('payment_pending'), false);
  assert.equal(shouldCancelSwapOnDelist('cancelled'), false);

  assert.equal(shouldBlockDelistForSwap('payment_pending'), true);
  assert.equal(shouldBlockDelistForSwap('escrow_held'), true);
  assert.equal(shouldBlockDelistForSwap('disputed'), true);
  assert.equal(shouldBlockDelistForSwap('pending'), false);
  assert.equal(shouldBlockDelistForSwap('cancelled'), false);
});
