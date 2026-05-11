import test from 'node:test';
import assert from 'node:assert/strict';
import { buildVouchEligibility, cleanVouchNote } from '../utils/vouching.js';

test('vouch eligibility blocks anonymous self duplicate and low-history users', () => {
  assert.equal(buildVouchEligibility({ viewerId: null, voucheeId: 'seller-1' }).eligible, false);
  assert.equal(buildVouchEligibility({ viewerId: 'user-1', voucheeId: 'user-1' }).reason, 'You cannot vouch for yourself');
  assert.equal(buildVouchEligibility({ viewerId: 'user-1', voucheeId: 'seller-1', alreadyVouched: true }).reason, 'You already vouched for this seller');

  const lowHistory = buildVouchEligibility({
    viewerId: 'user-1',
    voucheeId: 'seller-1',
    completedTransactions: 2
  });
  assert.equal(lowHistory.eligible, false);
  assert.equal(lowHistory.completed_transactions, 2);
});

test('vouch eligibility allows users with enough completed transactions', () => {
  const result = buildVouchEligibility({
    viewerId: 'user-1',
    voucheeId: 'seller-1',
    completedTransactions: 3
  });
  assert.equal(result.eligible, true);
  assert.equal(result.completed_transactions, 3);
});

test('vouch notes are trimmed and capped for compact storefront display', () => {
  const result = cleanVouchNote(`  ${'trusted '.repeat(40)}  `);
  assert.equal(result.length, 180);
  assert.equal(result.startsWith('trusted'), true);
});

