import test from 'node:test';
import assert from 'node:assert/strict';
import { aggregateRefundStatus, normalizeRefundAmount, refundStatusFromGateway } from '../utils/refunds.js';

test('normalizes refund amounts from explicit or fallback values', () => {
  assert.equal(normalizeRefundAmount(125.456), 125.46);
  assert.equal(normalizeRefundAmount(null, 99.991), 99.99);
  assert.equal(normalizeRefundAmount('bad', 50), 0);
});

test('maps gateway refund states into stored audit states', () => {
  assert.equal(refundStatusFromGateway(null), 'not_required');
  assert.equal(refundStatusFromGateway({ status: 'processed' }), 'processed');
  assert.equal(refundStatusFromGateway({ status: 'unknown' }), 'pending');
});

test('aggregates multiple refund states conservatively', () => {
  assert.equal(aggregateRefundStatus([]), 'not_required');
  assert.equal(aggregateRefundStatus([{ status: 'processed' }, { status: 'pending' }]), 'pending');
  assert.equal(aggregateRefundStatus([{ status: 'processed' }, { status: 'failed' }]), 'failed');
  assert.equal(aggregateRefundStatus([{ status: 'processed' }, { status: 'processed' }]), 'processed');
});
