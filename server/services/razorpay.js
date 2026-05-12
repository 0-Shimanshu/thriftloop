import Razorpay from 'razorpay';
import crypto from 'crypto';
import { requireEnv, missingEnv } from '../utils/integrationConfig.js';

const requiredRazorpayKeys = ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET'];

export const razorpayConfigStatus = (env = process.env) => {
  const missing = missingEnv(requiredRazorpayKeys, env);
  return { configured: missing.length === 0, missing };
};

export const createRazorpayClient = (env = process.env) => {
  requireEnv('razorpay', requiredRazorpayKeys, env);
  return new Razorpay({
    key_id: env.RAZORPAY_KEY_ID,
    key_secret: env.RAZORPAY_KEY_SECRET
  });
};

export const createPaymentOrder = async (amount, notes = {}) => {
  const value = Number(amount);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error('Payment amount must be greater than zero');
  }

  const razorpay = createRazorpayClient();
  return razorpay.orders.create({
    amount: Math.round(value * 100),
    currency: 'INR',
    receipt: `tl_${String(notes.transaction_id || notes.rental_id || notes.swap_id || Date.now()).slice(0, 32)}`,
    notes
  });
};

export const issueRefund = async ({ paymentId, amount, notes = {}, receipt } = {}) => {
  if (!paymentId) throw new Error('paymentId is required to issue a refund');

  const refundAmount = amount === undefined || amount === null ? null : Number(amount);
  if (refundAmount !== null && (!Number.isFinite(refundAmount) || refundAmount <= 0)) {
    throw new Error('Refund amount must be greater than zero');
  }

  const amountInPaise = refundAmount === null ? undefined : Math.round(refundAmount * 100);
  if (amountInPaise !== undefined && amountInPaise < 100) {
    throw new Error('Refund amount must be at least INR 1');
  }

  const razorpay = createRazorpayClient();

  const payload = {
    speed: process.env.RAZORPAY_REFUND_SPEED || 'normal',
    notes,
    receipt
  };
  if (amountInPaise !== undefined) payload.amount = amountInPaise;

  return razorpay.payments.refund(paymentId, payload);
};

export const verifyPayment = ({ orderId, paymentId, signature }) => {
  if (!process.env.RAZORPAY_KEY_SECRET) return false;
  if (!orderId || !paymentId || !signature) return false;

  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  return expected === signature;
};

export const verifyWebhookSignature = ({ rawBody, signature, secret = process.env.RAZORPAY_WEBHOOK_SECRET }) => {
  if (!rawBody || !signature || !secret) return false;
  const body = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody));
  const expected = crypto.createHmac('sha256', secret).update(body).digest('hex');
  return expected === signature;
};
