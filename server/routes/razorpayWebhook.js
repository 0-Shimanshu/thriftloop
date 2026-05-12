import express from 'express';
import { verifyWebhookSignature } from '../services/razorpay.js';
import { supabase } from '../services/supabase.js';
import { asyncHandler, fail, ok } from '../utils/http.js';

const router = express.Router();

const parseWebhookBody = (body) => {
  const text = Buffer.isBuffer(body) ? body.toString('utf8') : String(body || '');
  return JSON.parse(text || '{}');
};

router.post('/', asyncHandler(async (req, res) => {
  if (!process.env.RAZORPAY_WEBHOOK_SECRET) {
    return fail(res, 503, 'Razorpay webhook secret is not configured', 'RAZORPAY_WEBHOOK_NOT_CONFIGURED');
  }

  const signature = req.get('x-razorpay-signature');
  if (!verifyWebhookSignature({ rawBody: req.body, signature })) {
    return fail(res, 400, 'Invalid Razorpay webhook signature');
  }

  const event = parseWebhookBody(req.body);
  const payment = event.payload?.payment?.entity;
  if (event.event === 'payment.captured' && payment?.order_id && payment?.id) {
    await supabase
      .from('transactions')
      .update({ razorpay_payment_id: payment.id })
      .eq('razorpay_order_id', payment.order_id)
      .is('razorpay_payment_id', null);

    await supabase
      .from('swap_payments')
      .update({ razorpay_payment_id: payment.id })
      .eq('razorpay_order_id', payment.order_id)
      .is('razorpay_payment_id', null);
  }

  ok(res, { received: true, event: event.event || null });
}));

export default router;
