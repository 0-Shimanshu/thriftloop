import test from 'node:test';
import assert from 'node:assert/strict';
import { validateRentalDates } from '../utils/rentalDates.js';
import { rentalPriceSummary } from '../../client/src/utils/rentalDates.js';

const today = new Date('2026-05-18T10:00:00.000Z');

test('rental date validation accepts future ranges and returns day count', () => {
  const result = validateRentalDates({
    startDate: '2026-05-19',
    endDate: '2026-05-22',
    today
  });

  assert.deepEqual(result, { ok: true, days: 3 });
});

test('rental date validation rejects past or reversed ranges', () => {
  assert.deepEqual(validateRentalDates({
    startDate: '2026-05-17',
    endDate: '2026-05-19',
    today
  }), { ok: false, message: 'Rental start date cannot be in the past' });

  assert.deepEqual(validateRentalDates({
    startDate: '2026-05-20',
    endDate: '2026-05-20',
    today
  }), { ok: false, message: 'Rental end date must be after start date' });
});

test('rental price summary does not invent a one-day charge for invalid dates', () => {
  const summary = rentalPriceSummary({
    startDate: '2026-05-20',
    endDate: '2026-05-20',
    pricePerDay: 250,
    deposit: 1000,
    today
  });

  assert.equal(summary.days, 0);
  assert.equal(summary.rent, 0);
  assert.equal(summary.total, 1000);
  assert.equal(summary.error, 'End date must be after start date');
});
