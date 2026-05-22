const handoffCompleteStatuses = ['return_window_open'];

export const rentalHandoffComplete = (rental) => (
  handoffCompleteStatuses.includes(rental?.transaction?.status)
);

export const canSubmitRentalReturn = (rental) => rental?.status === 'active' && rentalHandoffComplete(rental);

export const canProcessRentalReturn = ({ rental, isAdmin = false, isOwner = false } = {}) => {
  if (!rental || (!isAdmin && !isOwner)) return false;
  if (rental.status === 'returned') return true;
  return rental.status === 'disputed' && isAdmin;
};

export const rentalReturnStatusMessage = (rental) => {
  if (!rental) return '';
  if (rental.status === 'requested') return 'Rental request is waiting for seller approval. Payment is locked until approval.';
  if (rental.status === 'approved') return 'Rental is approved. The renter must pay rent and deposit before handoff starts.';
  if (rental.status === 'booked') return 'Rental is booked but not active yet. Return photos unlock after payment confirmation.';
  if (rental.status === 'active' && !rentalHandoffComplete(rental)) {
    return 'Rental payment is held. Return photos unlock after meetup QR confirmation or delivery receipt.';
  }
  if (rental.status === 'declined') return 'Rental request was declined before payment.';
  if (rental.status === 'disputed') return 'Rental return is disputed. Admin review is required.';
  return '';
};
