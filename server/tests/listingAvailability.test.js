import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hasValidRentalPricing,
  normalizeAvailableFor,
  requiresRentalPricing,
  validateAvailableFor
} from '../utils/listingAvailability.js';
import { listingModeError } from '../../client/src/utils/listingAvailability.js';

test('listing availability normalizes modes and removes duplicates', () => {
  assert.deepEqual(normalizeAvailableFor(['Buy', 'swap', 'buy', '', null, ' rental ']), ['buy', 'swap', 'rental']);
});

test('listing availability rejects empty and invalid mode selections', () => {
  assert.deepEqual(validateAvailableFor([]), {
    ok: false,
    message: 'Select at least one listing mode',
    modes: []
  });

  assert.deepEqual(validateAvailableFor(['buy', 'auction']), {
    ok: false,
    message: 'Invalid listing mode: auction',
    modes: ['buy', 'auction']
  });
});

test('listing availability accepts valid marketplace modes', () => {
  assert.deepEqual(validateAvailableFor(['swap', 'rental']), {
    ok: true,
    modes: ['swap', 'rental']
  });
});

test('rental mode requires positive rental pricing', () => {
  assert.equal(requiresRentalPricing(['buy']), false);
  assert.equal(requiresRentalPricing(['rental']), true);
  assert.equal(hasValidRentalPricing({ pricePerDay: 200, deposit: 1000 }), true);
  assert.equal(hasValidRentalPricing({ pricePerDay: 0, deposit: 1000 }), false);
});

test('client listing mode helper matches server empty-state rule', () => {
  assert.equal(listingModeError([]), 'Select at least one listing mode');
  assert.equal(listingModeError(['buy']), '');
});
