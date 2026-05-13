const activeEscrow = new Set(['held', 'release_pending']);
const openOrderStatuses = new Set(['pending', 'payment_created', 'escrow_held', 'in_transit', 'return_window_open', 'disputed']);

export const money = (value) => Number(value || 0);

export const effectiveRefundedAmount = (transaction) => {
  const refund = money(transaction?.refunded_amount);
  if (refund > 0) return refund;
  return transaction?.escrow_status === 'refunded' ? money(transaction?.amount) : 0;
};

export const effectiveReleasedAmount = (transaction) => {
  const amount = money(transaction?.amount);
  if (transaction?.escrow_status === 'released') return Math.max(0, amount - effectiveRefundedAmount(transaction));
  if (transaction?.escrow_status === 'partial_release') {
    return Math.max(0, amount - effectiveRefundedAmount(transaction));
  }
  return 0;
};

export const statusLabel = (txn, role) => {
  const refundStatus = txn.refund_status && !['not_required', 'processed'].includes(txn.refund_status)
    ? ` (${txn.refund_status})`
    : '';
  if (txn.status === 'pending' || txn.status === 'payment_created') {
    return role === 'seller' ? 'Buyer checkout pending' : 'Payment pending';
  }
  if (txn.escrow_status === 'held') return role === 'seller' ? 'Buyer paid, funds held' : 'Payment held';
  if (txn.escrow_status === 'release_pending') return 'Return window active';
  if (txn.escrow_status === 'released') return role === 'seller' ? 'Released to you' : 'Released to seller';
  if (txn.escrow_status === 'refunded') return role === 'buyer' ? `Refunded to you${refundStatus}` : `Refunded to buyer${refundStatus}`;
  if (txn.escrow_status === 'partial_release') return role === 'buyer' ? `Partial refund${refundStatus}` : `Partial seller release${refundStatus}`;
  return txn.status.replaceAll('_', ' ');
};

export const isOpenOrder = (txn) => openOrderStatuses.has(txn?.status) || activeEscrow.has(txn?.escrow_status);

export const summarizeTransactionForVault = ({ transaction, userId, counterparty }) => {
  const role = transaction.buyer_id === userId ? 'buyer' : 'seller';
  const amount = money(transaction.amount);
  const refundedAmount = effectiveRefundedAmount(transaction);
  const releasedAmount = effectiveReleasedAmount(transaction);

  return {
    id: transaction.id,
    role,
    type: transaction.type,
    status: transaction.status,
    escrow_status: transaction.escrow_status,
    refund_status: transaction.refund_status || null,
    razorpay_refund_id: transaction.razorpay_refund_id || null,
    is_open: isOpenOrder(transaction),
    label: statusLabel(transaction, role),
    amount,
    refunded_amount: refundedAmount,
    released_amount: releasedAmount,
    created_at: transaction.created_at,
    return_window_end: transaction.return_window_end,
    listing: transaction.listing,
    counterparty
  };
};

export const buildVaultSummary = (items = []) => {
  const summary = {
    buyer_held: 0,
    seller_pending: 0,
    released_to_you: 0,
    refunded_to_you: 0,
    partial_release: 0,
    active_count: 0
  };

  for (const item of items) {
    if (activeEscrow.has(item.escrow_status)) {
      summary.active_count += 1;
      if (item.role === 'buyer') summary.buyer_held += item.amount;
      if (item.role === 'seller') summary.seller_pending += item.amount;
    }
    if (item.role === 'seller') summary.released_to_you += item.released_amount;
    if (item.role === 'buyer') summary.refunded_to_you += item.refunded_amount;
    if (item.escrow_status === 'partial_release') summary.partial_release += item.amount;
  }

  return summary;
};
