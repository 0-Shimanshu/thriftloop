const steps = [
  ['pending', 'Paid'],
  ['escrow_held', 'Dispatched'],
  ['return_window_open', 'Delivered'],
  ['completed', 'Confirmed']
];

const statusRank = {
  pending: 0,
  payment_created: 0,
  escrow_held: 1,
  in_transit: 1,
  return_window_open: 2,
  disputed: 2,
  completed: 3,
  cancelled: -1,
  refunded: -1
};

const EscrowProgressBar = ({ status = 'pending' }) => {
  const activeIndex = statusRank[status] ?? 0;

  return (
    <div className="escrow-progress" aria-label={`Escrow progress: ${status.replaceAll('_', ' ')}`}>
      {steps.map(([key, label], index) => (
        <span key={key} className={index <= activeIndex ? 'done' : ''}>
          <i />
          {label}
        </span>
      ))}
    </div>
  );
};

export default EscrowProgressBar;
