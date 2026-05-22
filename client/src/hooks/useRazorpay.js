import toast from 'react-hot-toast';
import api from '../lib/api';

export const useRazorpay = () => {
  const demoPaymentPromptEnabled = import.meta.env.VITE_ENABLE_DEMO_PAYMENT === 'true';

  const shouldUseDemoPayment = (label) => (
    demoPaymentPromptEnabled
    && window.confirm(`${label}\n\nIs this a demo/test payment?\n\nChoose OK to skip Razorpay and mark escrow as paid. Choose Cancel to open Razorpay Checkout.`)
  );

  const loadScript = () => new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

  const payTransaction = async (transactionId, onSuccess) => {
    if (shouldUseDemoPayment('Secure checkout')) {
      await api.post('/api/transactions/demo-confirm-payment', { transaction_id: transactionId });
      toast.success('Payment captured for demo');
      onSuccess?.();
      return;
    }

    const { data: order } = await api.post('/api/transactions/payment-order', { transaction_id: transactionId });
    const loaded = await loadScript();
    if (!loaded) throw new Error('Payment gateway failed to load');
    const checkout = new window.Razorpay({
      key: order.key_id,
      amount: order.amount,
      currency: order.currency,
      name: 'ThriftLoop',
      description: 'Secure escrow payment',
      order_id: order.order_id,
      handler: async (response) => {
        await api.post('/api/transactions/confirm-payment', {
          transaction_id: transactionId,
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature
        });
        toast.success('Payment captured');
        onSuccess?.();
      },
      theme: { color: '#2f6f5e' }
    });
    checkout.open();
  };

  const payRental = async (rentalId, onSuccess) => {
    if (shouldUseDemoPayment('Rental checkout')) {
      await api.post('/api/rental/demo-confirm-payment', { rental_id: rentalId });
      toast.success('Rental payment captured for demo');
      onSuccess?.();
      return;
    }

    const { data: order } = await api.post('/api/rental/payment-order', { rental_id: rentalId });
    const loaded = await loadScript();
    if (!loaded) throw new Error('Payment gateway failed to load');
    const checkout = new window.Razorpay({
      key: order.key_id,
      amount: order.amount,
      currency: order.currency,
      name: 'ThriftLoop',
      description: 'Rental rent and deposit escrow',
      order_id: order.order_id,
      handler: async (response) => {
        await api.post('/api/rental/confirm-payment', {
          rental_id: rentalId,
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature
        });
        toast.success('Rental payment captured');
        onSuccess?.();
      },
      theme: { color: '#2f6f5e' }
    });
    checkout.open();
  };

  const paySwap = async (swapId, onSuccess) => {
    if (shouldUseDemoPayment('Swap escrow checkout')) {
      const { data } = await api.put(`/api/swap/${swapId}/demo-pay-gap`);
      toast.success(data?.all_paid ? 'Swap escrow held for demo' : 'Swap payment captured for demo');
      onSuccess?.(data);
      return data;
    }

    const { data: order } = await api.post(`/api/swap/${swapId}/payment-order`);
    const loaded = await loadScript();
    if (!loaded) throw new Error('Payment gateway failed to load');
    const checkout = new window.Razorpay({
      key: order.key_id,
      amount: order.amount,
      currency: order.currency,
      name: 'ThriftLoop',
      description: 'Swap value gap and safety deposit escrow',
      order_id: order.order_id,
      handler: async (response) => {
        const { data } = await api.put(`/api/swap/${swapId}/pay-gap`, {
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature
        });
        toast.success(data?.all_paid ? 'Swap escrow held' : 'Swap payment captured');
        onSuccess?.(data);
      },
      theme: { color: '#2f6f5e' }
    });
    checkout.open();
    return null;
  };

  return { payTransaction, payRental, paySwap };
};
