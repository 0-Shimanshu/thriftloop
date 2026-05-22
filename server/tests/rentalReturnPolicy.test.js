import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeRentalReturnDecision,
  rentalReturnProcessingError,
  rentalReturnSubmissionError
} from '../utils/rentalReturnPolicy.js';
import {
  canProcessRentalReturn,
  canSubmitRentalReturn,
  rentalReturnStatusMessage
} from '../../client/src/utils/rentalReturnPolicy.js';

test('rental owner can release the full deposit without admin review', () => {
  assert.deepEqual(normalizeRentalReturnDecision({
    returnStatus: 'returned_ok',
    damageDeducted: 0,
    deposit: 500,
    actorRole: 'owner'
  }), {
    ok: true,
    rentalStatus: 'completed',
    transactionStatus: 'completed',
    escrowStatus: 'released',
    deducted: 0,
    released: 500,
    listingStatus: 'active'
  });
});

test('rental owner cannot deduct damage without admin review', () => {
  assert.deepEqual(normalizeRentalReturnDecision({
    returnStatus: 'returned_damaged',
    damageDeducted: 200,
    deposit: 500,
    actorRole: 'owner'
  }), {
    ok: false,
    message: 'Damage deductions require admin review'
  });
});

test('rental admin can approve a partial deposit release', () => {
  assert.deepEqual(normalizeRentalReturnDecision({
    returnStatus: 'returned_damaged',
    damageDeducted: 200,
    deposit: 500,
    actorRole: 'admin'
  }), {
    ok: true,
    rentalStatus: 'completed',
    transactionStatus: 'completed',
    escrowStatus: 'partial_release',
    deducted: 200,
    released: 300,
    listingStatus: 'active'
  });
});

test('rental disputed state keeps escrow held for admin review', () => {
  assert.deepEqual(normalizeRentalReturnDecision({
    returnStatus: 'disputed',
    damageDeducted: 0,
    deposit: 500,
    actorRole: 'admin'
  }), {
    ok: true,
    rentalStatus: 'disputed',
    transactionStatus: 'disputed',
    escrowStatus: 'held',
    deducted: 0,
    released: 0,
    listingStatus: 'rented'
  });
});

test('rental return photos unlock only after active rental handoff is confirmed', () => {
  assert.equal(rentalReturnSubmissionError({ status: 'booked' }), 'Rental must be active before return photos can be submitted');
  assert.equal(
    rentalReturnSubmissionError({ status: 'active', transaction: { status: 'escrow_held' } }),
    'Item handoff or delivery must be confirmed before return photos can be submitted'
  );
  assert.equal(rentalReturnSubmissionError({ status: 'active', transaction: { status: 'return_window_open' } }), '');
  assert.equal(canSubmitRentalReturn({ status: 'booked' }), false);
  assert.equal(canSubmitRentalReturn({ status: 'active', transaction: { status: 'escrow_held' } }), false);
  assert.equal(canSubmitRentalReturn({ status: 'active', transaction: { status: 'return_window_open' } }), true);
  assert.match(rentalReturnStatusMessage({ status: 'booked' }), /not active yet/);
  assert.match(
    rentalReturnStatusMessage({ status: 'active', transaction: { status: 'escrow_held' } }),
    /meetup QR confirmation or delivery receipt/
  );
});

test('disputed rental returns are admin-only for processing', () => {
  assert.equal(rentalReturnProcessingError({
    rental: { status: 'disputed' },
    actorRole: 'owner'
  }), 'Admin review is required for disputed rental returns');

  assert.equal(rentalReturnProcessingError({
    rental: { status: 'disputed' },
    actorRole: 'admin'
  }), '');

  assert.equal(canProcessRentalReturn({ rental: { status: 'disputed' }, isOwner: true }), false);
  assert.equal(canProcessRentalReturn({ rental: { status: 'disputed' }, isAdmin: true }), true);
});
