export const paymentConfirmationError = ({
  record,
  orderId,
  allowedStatuses = ['payment_created'],
  confirmedStatuses = ['escrow_held', 'return_window_open', 'completed'],
  recordName = 'Payment record'
} = {}) => {
  if (!record) return `${recordName} not found`;
  if (!orderId) return 'Razorpay order is required';
  if (!record.razorpay_order_id) return 'Payment order has not been created';
  if (record.razorpay_order_id !== orderId) return 'Razorpay order does not match this payment';
  if (confirmedStatuses.includes(record.status)) return 'Payment is already confirmed';
  if (!allowedStatuses.includes(record.status)) return 'Payment cannot be confirmed now';
  return '';
};
