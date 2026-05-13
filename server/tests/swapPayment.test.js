import test from 'node:test';
import assert from 'node:assert/strict';
import {
  allSwapPaymentsPaid,
  isSwapListingAvailable,
  shouldCreateSwapTransaction,
  swapAvailabilityError
} from '../utils/swapPayment.js';

test('swap escrow requires both party payments', () => {
  assert.equal(allSwapPaymentsPaid([{ status: 'paid' }]), false);
  assert.equal(allSwapPaymentsPaid([{ status: 'paid' }, { status: 'pending' }]), false);
  assert.equal(allSwapPaymentsPaid([{ status: 'paid' }, { status: 'paid' }]), true);
});

test('swap transaction is created once only after both payments', () => {
  const payments = [{ status: 'paid' }, { status: 'paid' }];

  assert.equal(shouldCreateSwapTransaction({ payments, transactionId: null }), true);
  assert.equal(shouldCreateSwapTransaction({ payments, transactionId: 'txn-1' }), false);
});

test('swap listing availability requires active swap-enabled listings', () => {
  assert.equal(isSwapListingAvailable({ status: 'active', available_for: ['buy', 'swap'] }), true);
  assert.equal(isSwapListingAvailable({ status: 'delisted', available_for: ['swap'] }), false);
  assert.equal(isSwapListingAvailable({ status: 'active', available_for: ['buy'] }), false);
  assert.equal(isSwapListingAvailable(null), false);
});

test('swap availability error identifies which side became unavailable', () => {
  const active = { status: 'active', available_for: ['swap'] };

  assert.equal(swapAvailabilityError({ listingA: active, listingB: active }), null);
  assert.equal(
    swapAvailabilityError({ listingA: { status: 'delisted', available_for: ['swap'] }, listingB: active }),
    'Your swap item is no longer active for swaps'
  );
  assert.equal(
    swapAvailabilityError({ listingA: active, listingB: { status: 'active', available_for: ['buy'] } }),
    'The requested item is no longer active for swaps'
  );
});
