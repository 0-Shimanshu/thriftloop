import test from 'node:test';
import assert from 'node:assert/strict';
import { paymentConfirmationError } from '../utils/paymentConfirmation.js';

test('payment confirmation requires the stored Razorpay order', () => {
  assert.equal(
    paymentConfirmationError({ record: null, orderId: 'order_1' }),
    'Payment record not found'
  );

  assert.equal(
    paymentConfirmationError({ record: { status: 'payment_created' }, orderId: 'order_1' }),
    'Payment order has not been created'
  );

  assert.equal(
    paymentConfirmationError({
      record: { status: 'payment_created', razorpay_order_id: 'order_expected' },
      orderId: 'order_other'
    }),
    'Razorpay order does not match this payment'
  );

  assert.equal(
    paymentConfirmationError({
      record: { status: 'pending', razorpay_order_id: 'order_expected' },
      orderId: 'order_expected'
    }),
    'Payment cannot be confirmed now'
  );

  assert.equal(
    paymentConfirmationError({
      record: { status: 'escrow_held', razorpay_order_id: 'order_expected' },
      orderId: 'order_expected'
    }),
    'Payment is already confirmed'
  );

  assert.equal(
    paymentConfirmationError({
      record: { status: 'payment_created', razorpay_order_id: 'order_expected' },
      orderId: 'order_expected'
    }),
    ''
  );
});

test('payment confirmation supports swap payment status rules', () => {
  assert.equal(
    paymentConfirmationError({
      record: { status: 'pending', razorpay_order_id: 'order_swap' },
      orderId: 'order_swap',
      allowedStatuses: ['pending'],
      confirmedStatuses: ['paid', 'refunded'],
      recordName: 'Swap payment'
    }),
    ''
  );

  assert.equal(
    paymentConfirmationError({
      record: { status: 'paid', razorpay_order_id: 'order_swap' },
      orderId: 'order_swap',
      allowedStatuses: ['pending'],
      confirmedStatuses: ['paid', 'refunded'],
      recordName: 'Swap payment'
    }),
    'Payment is already confirmed'
  );
});
