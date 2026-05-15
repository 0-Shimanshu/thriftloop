import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateTrustScore, userLostDispute } from '../utils/trustScore.js';

test('trust score combines completed transactions, vouches, and verified bonus with a max of 5', () => {
  const score = calculateTrustScore({
    completedTransactions: 8,
    vouchesReceived: 3,
    verified: true
  });

  assert.equal(score, 5);
});

test('resolved disputes reduce trust score and floor at zero', () => {
  const score = calculateTrustScore({
    completedTransactions: 2,
    resolvedDisputesAgainst: 2,
    vouchesReceived: 0,
    verified: false
  });

  assert.equal(score, 0);
});

test('no-shows apply the meetup penalty without bypassing recalculation', () => {
  const score = calculateTrustScore({
    completedTransactions: 5,
    noShowsAgainst: 2,
    vouchesReceived: 0,
    verified: false
  });

  assert.equal(score, 1.5);
});

test('vouch bonus is capped at five points', () => {
  const score = calculateTrustScore({
    completedTransactions: 0,
    vouchesReceived: 12,
    verified: false
  });

  assert.equal(score, 5);
});

test('dispute blame follows admin decision semantics', () => {
  assert.equal(userLostDispute({
    status: 'resolved',
    admin_decision: 'buyer_wins',
    filed_by: 'buyer-1',
    against: 'seller-1'
  }, 'seller-1'), true);

  assert.equal(userLostDispute({
    status: 'resolved',
    admin_decision: 'seller_wins',
    filed_by: 'buyer-1',
    against: 'seller-1'
  }, 'buyer-1'), true);

  assert.equal(userLostDispute({
    status: 'resolved',
    admin_decision: 'no_action',
    filed_by: 'buyer-1',
    against: 'seller-1'
  }, 'seller-1'), false);
});
