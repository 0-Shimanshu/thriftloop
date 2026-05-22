import test from 'node:test';
import assert from 'node:assert/strict';
import { aggregateRefundStatus, normalizeRefundAmount, refundEscrowForTransaction, refundStatusFromGateway } from '../utils/refunds.js';

test('normalizes refund amounts from explicit or fallback values', () => {
  assert.equal(normalizeRefundAmount(125.456), 125.46);
  assert.equal(normalizeRefundAmount(null, 99.991), 99.99);
  assert.equal(normalizeRefundAmount('bad', 50), 0);
});

test('maps gateway refund states into stored audit states', () => {
  assert.equal(refundStatusFromGateway(null), 'not_required');
  assert.equal(refundStatusFromGateway({ status: 'mocked' }), 'mocked');
  assert.equal(refundStatusFromGateway({ status: 'processed' }), 'processed');
  assert.equal(refundStatusFromGateway({ status: 'unknown' }), 'pending');
});

test('aggregates multiple refund states conservatively', () => {
  assert.equal(aggregateRefundStatus([]), 'not_required');
  assert.equal(aggregateRefundStatus([{ status: 'processed' }, { status: 'pending' }]), 'pending');
  assert.equal(aggregateRefundStatus([{ status: 'processed' }, { status: 'failed' }]), 'failed');
  assert.equal(aggregateRefundStatus([{ status: 'mocked' }]), 'mocked');
  assert.equal(aggregateRefundStatus([{ status: 'processed' }, { status: 'processed' }]), 'processed');
});

test('demo payment refunds are recorded without calling Razorpay', async () => {
  const originalBypass = process.env.DEMO_PAYMENT_BYPASS;
  process.env.DEMO_PAYMENT_BYPASS = 'true';
  try {
    const { update } = await refundEscrowForTransaction({
      transaction: {
        id: 'txn-demo-rental',
        type: 'rental',
        amount: 1500,
        razorpay_payment_id: 'demo_payment_rental_123'
      },
      amount: 500,
      reason: 'rental_deposit_release'
    });

    assert.equal(update.refund_status, 'mocked');
    assert.equal(update.refunded_amount, 500);
    assert.equal(update.refund_metadata.mocked, true);
  } finally {
    if (originalBypass === undefined) delete process.env.DEMO_PAYMENT_BYPASS;
    else process.env.DEMO_PAYMENT_BYPASS = originalBypass;
  }
});
