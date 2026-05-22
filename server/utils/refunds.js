import { issueRefund } from '../services/razorpay.js';
import { supabase } from '../services/supabase.js';
import { isDemoPaymentEnabled, isDemoPaymentId } from './demoPayment.js';

const validGatewayStatuses = new Set(['mocked', 'pending', 'processed', 'failed']);

export const normalizeRefundAmount = (amount, fallback = 0) => {
  const value = amount === undefined || amount === null ? Number(fallback) : Number(amount);
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.round(value * 100) / 100;
};

export const refundStatusFromGateway = (refund) => {
  if (!refund) return 'not_required';
  return validGatewayStatuses.has(refund.status) ? refund.status : 'pending';
};

export const aggregateRefundStatus = (refunds = []) => {
  if (!refunds.length) return 'not_required';
  const statuses = refunds.map((refund) => refundStatusFromGateway(refund));
  if (statuses.includes('failed')) return 'failed';
  if (statuses.includes('pending')) return 'pending';
  if (statuses.includes('mocked')) return 'mocked';
  return 'processed';
};

const refundReceipt = (prefix, id) => `${prefix}_${String(id || 'manual').slice(0, 16)}_${Date.now()}`.slice(0, 40);

const shouldMockRefund = (transaction) => {
  if (process.env.RAZORPAY_REFUND_MODE === 'mock') return true;
  return isDemoPaymentEnabled() && isDemoPaymentId(transaction?.razorpay_payment_id);
};

export const refundTransactionPayment = async ({ transaction, amount, reason, notes = {} }) => {
  const refundAmount = normalizeRefundAmount(amount, transaction?.amount);
  if (!transaction?.razorpay_payment_id || refundAmount <= 0) {
    return {
      refund: null,
      update: {
        refunded_amount: 0,
        refund_status: 'not_required',
        refund_metadata: {
          reason,
          skipped: transaction?.razorpay_payment_id ? 'invalid_amount' : 'missing_payment_id'
        }
      }
    };
  }

  if (shouldMockRefund(transaction)) {
    const refundId = refundReceipt('tl_mock_refund', transaction.id);
    return {
      refund: { id: refundId, status: 'mocked' },
      update: {
        razorpay_refund_id: refundId,
        refunded_amount: refundAmount,
        refund_status: 'mocked',
        refund_metadata: {
          reason,
          refund_id: refundId,
          payment_id: transaction.razorpay_payment_id,
          amount: refundAmount,
          mocked: true
        }
      }
    };
  }

  const refund = await issueRefund({
    paymentId: transaction.razorpay_payment_id,
    amount: refundAmount,
    receipt: refundReceipt('tl_refund', transaction.id),
    notes: {
      transaction_id: transaction.id,
      reason,
      ...notes
    }
  });
  const refundStatus = refundStatusFromGateway(refund);
  if (refundStatus === 'failed') throw new Error('Razorpay refund failed');

  return {
    refund,
    update: {
      razorpay_refund_id: refund.id,
      refunded_amount: refundAmount,
      refund_status: refundStatus,
      refund_metadata: {
        reason,
        refund_id: refund.id,
        payment_id: transaction.razorpay_payment_id,
        amount: refundAmount
      }
    }
  };
};

export const refundSwapPayments = async ({ swapId, transactionId, amount, reason, notes = {} }) => {
  let query = supabase
    .from('swaps')
    .select('id, transaction_id, payments:swap_payments(*)');
  query = swapId ? query.eq('id', swapId) : query.eq('transaction_id', transactionId);
  const { data: swap } = await query.maybeSingle();

  const paidPayments = (swap?.payments || []).filter((payment) => payment.status === 'paid');
  let remaining = amount === undefined || amount === null ? null : normalizeRefundAmount(amount);
  const refunds = [];

  for (const payment of paidPayments) {
    if (remaining !== null && remaining <= 0) break;
    const paidAmount = normalizeRefundAmount(payment.amount_paid, payment.amount_due);
    const refundAmount = remaining === null ? paidAmount : Math.min(paidAmount, remaining);
    if (refundAmount <= 0 || !payment.razorpay_payment_id) continue;

    const refund = await issueRefund({
      paymentId: payment.razorpay_payment_id,
      amount: refundAmount,
      receipt: refundReceipt('tl_swap_refund', payment.id),
      notes: {
        swap_id: swap.id,
        swap_payment_id: payment.id,
        transaction_id: swap.transaction_id || transactionId || null,
        reason,
        ...notes
      }
    });
    const refundStatus = refundStatusFromGateway(refund);
    if (refundStatus === 'failed') throw new Error('Razorpay swap refund failed');

    refunds.push({ refund, payment, refundAmount });
    if (remaining !== null) remaining = Math.max(0, remaining - refundAmount);

    await supabase
      .from('swap_payments')
      .update({
        status: 'refunded',
        refunded_amount: refundAmount,
        razorpay_refund_id: refund.id,
        refund_status: refundStatus
      })
      .eq('id', payment.id);
  }

  return {
    refunds,
    total_refunded: refunds.reduce((sum, item) => sum + item.refundAmount, 0),
    refund_status: aggregateRefundStatus(refunds.map((item) => item.refund))
  };
};

export const refundSwapPaymentsForTransaction = async ({ transactionId, amount, reason, notes = {} }) => (
  refundSwapPayments({ transactionId, amount, reason, notes })
);

export const refundEscrowForTransaction = async ({ transaction, amount, reason, notes = {} }) => {
  if (transaction?.type === 'swap') {
    const swapRefunds = await refundSwapPaymentsForTransaction({
      transactionId: transaction.id,
      amount,
      reason,
      notes
    });

    return {
      refund: null,
      swapRefunds,
      update: {
        refunded_amount: swapRefunds.total_refunded,
        refund_status: swapRefunds.refund_status,
        refund_metadata: {
          reason,
          swap_refunds: swapRefunds.refunds.map(({ refund, payment, refundAmount }) => ({
          payment_id: payment.razorpay_payment_id,
          refund_id: refund.id,
          amount: refundAmount
        }))
      }
    }
    };
  }

  return refundTransactionPayment({ transaction, amount, reason, notes });
};
