export const isDemoPaymentEnabled = () => process.env.DEMO_PAYMENT_BYPASS === 'true';

export const isDemoPaymentId = (paymentId) => String(paymentId || '').startsWith('demo_payment_');

export const demoPaymentIds = (prefix, id) => {
  const stamp = Date.now();
  const shortId = String(id || 'payment').replace(/[^a-zA-Z0-9]/g, '').slice(0, 12);
  return {
    orderId: `demo_order_${prefix}_${shortId}_${stamp}`,
    paymentId: `demo_payment_${prefix}_${shortId}_${stamp}`
  };
};
