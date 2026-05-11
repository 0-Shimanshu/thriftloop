const statusTone = {
  active: 'good',
  completed: 'good',
  released: 'good',
  escrow_held: 'warn',
  return_window_open: 'warn',
  pending: 'neutral',
  payment_created: 'neutral',
  requested: 'neutral',
  delisted: 'neutral',
  approved: 'good',
  in_transit: 'info',
  rented: 'info',
  disputed: 'danger',
  declined: 'danger',
  cancelled: 'danger',
  refunded: 'info'
};

const StatusBadge = ({ status = 'pending', children }) => (
  <span className={`status-badge ${statusTone[status] || 'neutral'}`}>
    {children || String(status).replaceAll('_', ' ')}
  </span>
);

export default StatusBadge;
