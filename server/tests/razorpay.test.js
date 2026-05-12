import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  issueRefund,
  razorpayConfigStatus,
  verifyPayment,
  verifyWebhookSignature
} from '../services/razorpay.js';

test('razorpay config status reports missing live credentials', () => {
  assert.deepEqual(razorpayConfigStatus({}), {
    configured: false,
    missing: ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET']
  });
  assert.deepEqual(razorpayConfigStatus({
    RAZORPAY_KEY_ID: 'rzp_test_key',
    RAZORPAY_KEY_SECRET: 'secret'
  }), { configured: true, missing: [] });
});

test('does not accept arbitrary Razorpay payment signatures', () => {
  assert.equal(verifyPayment({
    orderId: 'order_bad_123',
    paymentId: 'pay_bad_123',
    signature: 'invalid'
  }), false);
});

test('verifies Razorpay checkout signatures with the configured secret', () => {
  const previousSecret = process.env.RAZORPAY_KEY_SECRET;
  process.env.RAZORPAY_KEY_SECRET = 'test_secret';
  try {
    const signature = crypto
      .createHmac('sha256', 'test_secret')
      .update('order_real|pay_real')
      .digest('hex');

    assert.equal(verifyPayment({ orderId: 'order_real', paymentId: 'pay_real', signature }), true);
    assert.equal(verifyPayment({ orderId: 'order_real', paymentId: 'pay_real', signature: 'wrong' }), false);
  } finally {
    if (previousSecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = previousSecret;
  }
});

test('refunds require live Razorpay credentials', async () => {
  const previousKey = process.env.RAZORPAY_KEY_ID;
  const previousSecret = process.env.RAZORPAY_KEY_SECRET;
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
  try {
    await assert.rejects(
      () => issueRefund({ paymentId: 'pay_real_123', amount: 250 }),
      /razorpay API is not configured/i
    );
  } finally {
    if (previousKey === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = previousKey;
    if (previousSecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = previousSecret;
  }
});

test('verifies Razorpay webhook signatures', () => {
  const body = Buffer.from(JSON.stringify({ event: 'payment.captured' }));
  const signature = crypto
    .createHmac('sha256', 'webhook_secret')
    .update(body)
    .digest('hex');

  assert.equal(verifyWebhookSignature({ rawBody: body, signature, secret: 'webhook_secret' }), true);
  assert.equal(verifyWebhookSignature({ rawBody: body, signature: 'bad', secret: 'webhook_secret' }), false);
});
