export const cleanVouchNote = (note) => String(note || '').trim().slice(0, 180);

export const buildVouchEligibility = ({
  viewerId,
  voucheeId,
  completedTransactions = 0,
  alreadyVouched = false
}) => {
  if (!viewerId) return { eligible: false, reason: 'Sign in to vouch' };
  if (!voucheeId) return { eligible: false, reason: 'Choose a user to vouch for' };
  if (viewerId === voucheeId) return { eligible: false, reason: 'You cannot vouch for yourself' };
  if (alreadyVouched) return { eligible: false, reason: 'You already vouched for this seller' };
  if (Number(completedTransactions || 0) < 3) {
    return {
      eligible: false,
      reason: 'You need 3 completed transactions to vouch',
      completed_transactions: Number(completedTransactions || 0)
    };
  }
  return {
    eligible: true,
    reason: 'Eligible to vouch',
    completed_transactions: Number(completedTransactions || 0)
  };
};

