const allowedStatuses = ['returned_ok', 'returned_damaged', 'disputed'];
const handoffCompleteStatuses = ['return_window_open'];

export const rentalHandoffComplete = (rental) => (
  handoffCompleteStatuses.includes(rental?.transaction?.status)
);

export const rentalReturnSubmissionError = (rental) => {
  if (!rental) return 'Rental not found';
  if (rental.status !== 'active') return 'Rental must be active before return photos can be submitted';
  if (!rentalHandoffComplete(rental)) return 'Item handoff or delivery must be confirmed before return photos can be submitted';
  return '';
};

export const rentalReturnProcessingError = ({ rental, actorRole = 'owner' } = {}) => {
  if (!rental) return 'Rental not found';
  if (!['returned', 'disputed'].includes(rental.status)) return 'Renter must submit return photos first';
  if (rental.status === 'disputed' && actorRole !== 'admin') return 'Admin review is required for disputed rental returns';
  return '';
};

export const normalizeRentalReturnDecision = ({
  returnStatus = 'returned_ok',
  damageDeducted = 0,
  deposit = 0,
  actorRole = 'owner'
} = {}) => {
  if (!allowedStatuses.includes(returnStatus)) {
    return { ok: false, message: 'Invalid return status' };
  }

  const maxDeposit = Math.max(Number(deposit || 0), 0);
  const deducted = Math.min(Math.max(Number(damageDeducted || 0), 0), maxDeposit);
  const isAdmin = actorRole === 'admin';

  if (!isAdmin && (returnStatus !== 'returned_ok' || deducted > 0)) {
    return {
      ok: false,
      message: 'Damage deductions require admin review'
    };
  }

  if (returnStatus === 'returned_damaged' && deducted <= 0) {
    return {
      ok: false,
      message: 'Damage deduction must be greater than zero'
    };
  }

  if (returnStatus === 'disputed') {
    return {
      ok: true,
      rentalStatus: 'disputed',
      transactionStatus: 'disputed',
      escrowStatus: 'held',
      deducted: 0,
      released: 0,
      listingStatus: 'rented'
    };
  }

  return {
    ok: true,
    rentalStatus: 'completed',
    transactionStatus: 'completed',
    escrowStatus: deducted > 0 ? 'partial_release' : 'released',
    deducted,
    released: maxDeposit - deducted,
    listingStatus: 'active'
  };
};
