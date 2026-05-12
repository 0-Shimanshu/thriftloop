import { hasCompleteDeliveryAddress } from './deliveryAddress.js';

const validDeliveryTypes = ['meetup', 'delivery'];

export const validateMeetupSchedule = ({ scheduled_time, location_note } = {}, now = new Date()) => {
  if (!scheduled_time) {
    return { ok: false, message: 'Meetup time is required' };
  }

  const scheduled = new Date(scheduled_time);
  if (Number.isNaN(scheduled.getTime())) {
    return { ok: false, message: 'Meetup time is invalid' };
  }

  if (scheduled.getTime() <= now.getTime()) {
    return { ok: false, message: 'Meetup time must be in the future' };
  }

  const location = String(location_note || '').trim().slice(0, 220);
  if (location.length < 4) {
    return { ok: false, message: 'Meetup location is required' };
  }

  return {
    ok: true,
    scheduled_time: scheduled.toISOString(),
    location_note: location
  };
};

export const meetupSchedulingError = ({ transaction, existingMeetup }) => {
  if (!transaction) return 'Transaction not found';
  if (transaction.status !== 'escrow_held') return 'Payment must be held first';
  if (transaction.delivery_type !== 'meetup') return 'Choose meetup before scheduling';
  if (existingMeetup) return 'Meetup is already scheduled for this transaction';
  return '';
};

export const fulfillmentChangeError = ({ transaction, existingMeetup, nextDeliveryType }) => {
  if (!validDeliveryTypes.includes(nextDeliveryType)) return 'Invalid delivery type';
  if (!transaction) return 'Transaction not found';
  if (transaction.status !== 'escrow_held') return 'Payment must be held first';
  if (transaction.delivery_awb) return 'Shipment already exists for this order';
  if (existingMeetup) return 'Fulfillment is locked after meetup is scheduled';
  if (
    hasCompleteDeliveryAddress(transaction.delivery_address)
    && transaction.delivery_type !== nextDeliveryType
  ) {
    return 'Fulfillment is locked after buyer delivery address is saved';
  }
  return '';
};
