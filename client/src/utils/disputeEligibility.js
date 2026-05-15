export const disputeTypeDetails = [
  {
    value: 'condition_mismatch',
    label: 'Condition mismatch',
    copy: 'The item condition, defects, size, or photos did not match the listing.'
  },
  {
    value: 'rental_damage',
    label: 'Rental damage',
    copy: 'A rental item was returned late, damaged, stained, or with missing parts.'
  },
  {
    value: 'swap_misrepresentation',
    label: 'Swap issue',
    copy: 'The swap item value, condition, or handoff differed from what was agreed.'
  }
];

export const availableDisputeTypes = ({ transaction, userId } = {}) => {
  const isBuyer = transaction?.buyer_id === userId;
  const isSeller = transaction?.seller_id === userId;
  if (!isBuyer && !isSeller) return [];

  return disputeTypeDetails.filter((type) => {
    if (type.value === 'condition_mismatch') return transaction?.type === 'buy' && isBuyer;
    if (type.value === 'rental_damage') return transaction?.type === 'rental';
    if (type.value === 'swap_misrepresentation') return transaction?.type === 'swap';
    return false;
  });
};

export const defaultDisputeType = ({ transaction, userId } = {}) => (
  availableDisputeTypes({ transaction, userId })[0]?.value || ''
);
