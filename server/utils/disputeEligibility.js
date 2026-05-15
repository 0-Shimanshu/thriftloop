export const disputeTypes = ['condition_mismatch', 'rental_damage', 'swap_misrepresentation'];

export const validateDisputeWindow = ({ transaction, now = new Date() } = {}) => {
  if (!transaction) return { ok: false, message: 'Transaction not found' };
  if (!['return_window_open', 'completed', 'disputed'].includes(transaction.status)) {
    return { ok: false, message: 'A dispute can only be filed after handoff or completion' };
  }

  if (!transaction.return_window_end) {
    return { ok: false, message: 'Return window is not available for this transaction' };
  }

  const returnWindowEnd = new Date(transaction.return_window_end);
  if (Number.isNaN(returnWindowEnd.getTime())) {
    return { ok: false, message: 'Return window is invalid for this transaction' };
  }

  if (now.getTime() > returnWindowEnd.getTime()) {
    return { ok: false, message: 'Return window has expired' };
  }

  return { ok: true };
};

export const validateDisputeTypeForTransaction = ({ type, transaction, userId } = {}) => {
  if (!disputeTypes.includes(type)) return { ok: false, message: 'Invalid dispute type' };
  if (!transaction) return { ok: false, message: 'Transaction not found' };

  const isBuyer = transaction.buyer_id === userId;
  const isSeller = transaction.seller_id === userId;
  if (!isBuyer && !isSeller) return { ok: false, message: 'Not part of this transaction' };

  if (type === 'condition_mismatch') {
    if (transaction.type !== 'buy') {
      return { ok: false, message: 'Condition mismatch disputes are only for buy transactions' };
    }
    if (!isBuyer) {
      return { ok: false, message: 'Only the buyer can file a condition mismatch dispute' };
    }
  }

  if (type === 'rental_damage' && transaction.type !== 'rental') {
    return { ok: false, message: 'Rental damage disputes are only for rental transactions' };
  }

  if (type === 'swap_misrepresentation' && transaction.type !== 'swap') {
    return { ok: false, message: 'Swap misrepresentation disputes are only for swap transactions' };
  }

  return { ok: true, isBuyer, isSeller };
};
