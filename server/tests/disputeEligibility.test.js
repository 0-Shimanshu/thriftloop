import test from 'node:test';
import assert from 'node:assert/strict';
import { validateDisputeTypeForTransaction, validateDisputeWindow } from '../utils/disputeEligibility.js';
import { availableDisputeTypes, defaultDisputeType } from '../../client/src/utils/disputeEligibility.js';

const baseTxn = {
  id: 'txn-1',
  buyer_id: 'buyer-1',
  seller_id: 'seller-1',
  status: 'return_window_open',
  return_window_end: '2026-05-18T12:00:00.000Z'
};

test('dispute window requires an active unexpired return window', () => {
  const now = new Date('2026-05-18T10:00:00.000Z');
  assert.deepEqual(validateDisputeWindow({ transaction: baseTxn, now }), { ok: true });

  assert.equal(validateDisputeWindow({
    transaction: { ...baseTxn, status: 'escrow_held' },
    now
  }).message, 'A dispute can only be filed after handoff or completion');

  assert.equal(validateDisputeWindow({
    transaction: { ...baseTxn, return_window_end: null },
    now
  }).message, 'Return window is not available for this transaction');

  assert.equal(validateDisputeWindow({
    transaction: baseTxn,
    now: new Date('2026-05-18T12:00:01.000Z')
  }).message, 'Return window has expired');
});

test('condition mismatch disputes are buyer-only buy transaction cases', () => {
  assert.deepEqual(validateDisputeTypeForTransaction({
    type: 'condition_mismatch',
    transaction: { ...baseTxn, type: 'buy' },
    userId: 'buyer-1'
  }), { ok: true, isBuyer: true, isSeller: false });

  assert.equal(validateDisputeTypeForTransaction({
    type: 'condition_mismatch',
    transaction: { ...baseTxn, type: 'buy' },
    userId: 'seller-1'
  }).message, 'Only the buyer can file a condition mismatch dispute');

  assert.equal(validateDisputeTypeForTransaction({
    type: 'condition_mismatch',
    transaction: { ...baseTxn, type: 'rental' },
    userId: 'buyer-1'
  }).message, 'Condition mismatch disputes are only for buy transactions');
});

test('rental and swap dispute types are scoped to their transaction type', () => {
  assert.equal(validateDisputeTypeForTransaction({
    type: 'rental_damage',
    transaction: { ...baseTxn, type: 'rental' },
    userId: 'seller-1'
  }).ok, true);

  assert.equal(validateDisputeTypeForTransaction({
    type: 'rental_damage',
    transaction: { ...baseTxn, type: 'buy' },
    userId: 'buyer-1'
  }).message, 'Rental damage disputes are only for rental transactions');

  assert.equal(validateDisputeTypeForTransaction({
    type: 'swap_misrepresentation',
    transaction: { ...baseTxn, type: 'swap' },
    userId: 'seller-1'
  }).ok, true);
});

test('client dispute type choices match transaction role and type', () => {
  assert.deepEqual(availableDisputeTypes({
    transaction: { ...baseTxn, type: 'buy' },
    userId: 'buyer-1'
  }).map((item) => item.value), ['condition_mismatch']);

  assert.deepEqual(availableDisputeTypes({
    transaction: { ...baseTxn, type: 'rental' },
    userId: 'seller-1'
  }).map((item) => item.value), ['rental_damage']);

  assert.equal(defaultDisputeType({
    transaction: { ...baseTxn, type: 'swap' },
    userId: 'seller-1'
  }), 'swap_misrepresentation');
});
