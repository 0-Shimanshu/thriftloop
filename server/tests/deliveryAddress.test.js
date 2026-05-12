import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanDeliveryAddress, hasCompleteDeliveryAddress } from '../utils/deliveryAddress.js';

test('delivery address cleaner trims values and detects missing required fields', () => {
  const { cleaned, missing } = cleanDeliveryAddress({
    name: '  Demo Buyer  ',
    phone: ' 9999999999 ',
    address: '  Main road ',
    city: ' Indore ',
    pincode: ' 452001 '
  });

  assert.equal(cleaned.name, 'Demo Buyer');
  assert.deepEqual(missing, []);
  assert.equal(hasCompleteDeliveryAddress(cleaned), true);
});

test('empty delivery address is allowed but partial address is rejected', () => {
  assert.deepEqual(cleanDeliveryAddress({}).missing, []);
  assert.deepEqual(cleanDeliveryAddress({ name: 'Demo Buyer' }).missing, ['phone', 'address', 'city', 'pincode']);
});

test('delivery pincode must be a six digit Indian postal code', () => {
  assert.deepEqual(cleanDeliveryAddress({
    name: 'Demo Buyer',
    phone: '9999999999',
    address: 'Main road',
    city: 'Indore',
    pincode: '452001'
  }).invalid, []);

  assert.deepEqual(cleanDeliveryAddress({
    name: 'Demo Buyer',
    phone: '9999999999',
    address: 'Main road',
    city: 'Indore',
    pincode: '4520AB'
  }).invalid, ['pincode']);
});
