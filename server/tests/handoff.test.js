import test from 'node:test';
import assert from 'node:assert/strict';
import { manualHandoffError } from '../utils/handoff.js';

test('manual handoff is admin-only and respects delivery prerequisites', () => {
  assert.equal(manualHandoffError({ transaction: null, isAdmin: true }), 'Transaction not found');
  assert.equal(
    manualHandoffError({ transaction: { status: 'escrow_held', delivery_type: 'meetup' }, isAdmin: false }),
    'Only admin can manually confirm handoff'
  );
  assert.equal(
    manualHandoffError({ transaction: { status: 'pending', delivery_type: 'meetup' }, isAdmin: true }),
    'Handoff cannot be confirmed now'
  );
  assert.equal(
    manualHandoffError({ transaction: { status: 'escrow_held', delivery_type: 'delivery' }, isAdmin: true }),
    'Shipment must be created before delivery handoff can be manually confirmed'
  );
  assert.equal(
    manualHandoffError({ transaction: { status: 'escrow_held', delivery_type: 'delivery', delivery_awb: 'DEMO123' }, isAdmin: true }),
    ''
  );
});
