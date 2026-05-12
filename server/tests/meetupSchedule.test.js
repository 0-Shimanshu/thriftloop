import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fulfillmentChangeError,
  meetupSchedulingError,
  validateMeetupSchedule
} from '../utils/meetupSchedule.js';
import {
  buildMeetupPayload,
  defaultMeetupForm,
  meetupScheduleError
} from '../../client/src/utils/meetupSchedule.js';

const now = new Date('2026-05-18T10:00:00.000Z');

test('meetup schedule validation requires a future valid time and location', () => {
  assert.equal(validateMeetupSchedule({}, now).message, 'Meetup time is required');
  assert.equal(validateMeetupSchedule({ scheduled_time: 'bad', location_note: 'Gate' }, now).message, 'Meetup time is invalid');
  assert.equal(validateMeetupSchedule({ scheduled_time: '2026-05-18T09:59:00.000Z', location_note: 'Gate' }, now).message, 'Meetup time must be in the future');
  assert.equal(validateMeetupSchedule({ scheduled_time: '2026-05-18T10:30:00.000Z', location_note: ' A ' }, now).message, 'Meetup location is required');

  assert.deepEqual(validateMeetupSchedule({
    scheduled_time: '2026-05-18T10:30:00.000Z',
    location_note: '  Campus gate  '
  }, now), {
    ok: true,
    scheduled_time: '2026-05-18T10:30:00.000Z',
    location_note: 'Campus gate'
  });
});

test('meetup scheduling follows transaction state and uniqueness rules', () => {
  assert.equal(meetupSchedulingError({ transaction: { status: 'pending', delivery_type: 'meetup' } }), 'Payment must be held first');
  assert.equal(meetupSchedulingError({ transaction: { status: 'escrow_held', delivery_type: 'delivery' } }), 'Choose meetup before scheduling');
  assert.equal(meetupSchedulingError({
    transaction: { status: 'escrow_held', delivery_type: 'meetup' },
    existingMeetup: { id: 'meetup-1' }
  }), 'Meetup is already scheduled for this transaction');
  assert.equal(meetupSchedulingError({ transaction: { status: 'escrow_held', delivery_type: 'meetup' } }), '');
});

test('fulfillment choice locks after concrete meetup or delivery progress', () => {
  assert.equal(fulfillmentChangeError({
    transaction: { status: 'escrow_held', delivery_type: 'meetup' },
    nextDeliveryType: 'pickup'
  }), 'Invalid delivery type');

  assert.equal(fulfillmentChangeError({
    transaction: { status: 'escrow_held', delivery_type: 'meetup' },
    existingMeetup: { id: 'meetup-1' },
    nextDeliveryType: 'delivery'
  }), 'Fulfillment is locked after meetup is scheduled');

  assert.equal(fulfillmentChangeError({
    transaction: {
      status: 'escrow_held',
      delivery_type: 'delivery',
      delivery_address: { name: 'A', phone: '1', address: 'Street', city: 'Indore', pincode: '452001' }
    },
    nextDeliveryType: 'meetup'
  }), 'Fulfillment is locked after buyer delivery address is saved');

  assert.equal(fulfillmentChangeError({
    transaction: { status: 'escrow_held', delivery_type: 'meetup' },
    nextDeliveryType: 'delivery'
  }), '');
});

test('client meetup helpers match server-visible scheduling rules', () => {
  const form = defaultMeetupForm(now);
  assert.equal(new Date(form.scheduled_time).getTime(), now.getTime() + 60 * 60 * 1000);
  assert.equal(meetupScheduleError({ ...form, location_note: '' }, now), 'Meetup location is required');
  assert.equal(meetupScheduleError({ ...form, location_note: 'Campus gate' }, now), '');
  assert.equal(buildMeetupPayload({ ...form, location_note: ' Campus gate ' }).location_note, 'Campus gate');
});
