import toast from 'react-hot-toast';
import api from '../lib/api';

export const useRazorpay = () => {
  const loadScript = () => new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

  const payTransaction = async (transactionId, onSuccess) => {
    const { data: order } = await api.post('/api/transactions/payment-order', { transaction_id: transactionId });
    if (order.demo_payment_confirmed) {
      toast.success('Demo payment captured');
      onSuccess?.(order.transaction);
      return;
    }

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
    const { data: order } = await api.post('/api/rental/payment-order', { rental_id: rentalId });
    if (order.demo_payment_confirmed) {
      toast.success('Demo rental payment captured');
      onSuccess?.(order.transaction);
      return;
    }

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
    const { data: order } = await api.post(`/api/swap/${swapId}/payment-order`);
    if (order.demo_payment_confirmed) {
      toast.success('Demo swap payment captured');
      onSuccess?.(order);
      return order;
    }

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
