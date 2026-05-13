import test from 'node:test';
import assert from 'node:assert/strict';
import { buildVaultSummary, effectiveRefundedAmount, effectiveReleasedAmount, isOpenOrder, summarizeTransactionForVault } from '../utils/vaultLedger.js';

test('vault derives refund and seller release amounts for partial outcomes', () => {
  const txn = { amount: 1000, escrow_status: 'partial_release', refunded_amount: 250 };

  assert.equal(effectiveRefundedAmount(txn), 250);
  assert.equal(effectiveReleasedAmount(txn), 750);
});

test('vault treats full refunded transactions as refunded amount when audit amount is absent', () => {
  const txn = { amount: 700, escrow_status: 'refunded', refunded_amount: 0 };

  assert.equal(effectiveRefundedAmount(txn), 700);
  assert.equal(effectiveReleasedAmount(txn), 0);
});

test('vault subtracts recorded refunds from released seller amount', () => {
  const txn = { amount: 1200, escrow_status: 'released', refunded_amount: 500 };

  assert.equal(effectiveReleasedAmount(txn), 700);
});

test('vault summary separates buyer refunds and seller releases', () => {
  const buyerPartial = summarizeTransactionForVault({
    userId: 'buyer-1',
    transaction: {
      id: 'txn-1',
      buyer_id: 'buyer-1',
      seller_id: 'seller-1',
      amount: 1000,
      refunded_amount: 300,
      escrow_status: 'partial_release',
      status: 'completed',
      type: 'buy'
    }
  });
  const sellerPartial = summarizeTransactionForVault({
    userId: 'seller-1',
    transaction: {
      id: 'txn-1',
      buyer_id: 'buyer-1',
      seller_id: 'seller-1',
      amount: 1000,
      refunded_amount: 300,
      escrow_status: 'partial_release',
      status: 'completed',
      type: 'buy'
    }
  });

  assert.deepEqual(buildVaultSummary([buyerPartial]).refunded_to_you, 300);
  assert.deepEqual(buildVaultSummary([sellerPartial]).released_to_you, 700);
});

test('vault keeps pending reserved checkouts in open orders', () => {
  assert.equal(isOpenOrder({ status: 'pending', escrow_status: 'pending' }), true);
  assert.equal(isOpenOrder({ status: 'payment_created', escrow_status: 'pending' }), true);
  assert.equal(isOpenOrder({ status: 'completed', escrow_status: 'released' }), false);

  const sellerPending = summarizeTransactionForVault({
    userId: 'seller-1',
    transaction: {
      id: 'txn-pending',
      buyer_id: 'buyer-1',
      seller_id: 'seller-1',
      amount: 900,
      escrow_status: 'pending',
      status: 'pending',
      type: 'buy'
    }
  });

  assert.equal(sellerPending.is_open, true);
  assert.equal(sellerPending.label, 'Buyer checkout pending');
});
