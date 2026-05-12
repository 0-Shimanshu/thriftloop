import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createShipment,
  extractAwbCode,
  getServiceabilityRates,
  shiprocketConfigStatus,
  trackShipment
} from '../services/shiprocket.js';

test('shiprocket config status defaults to dummy mode without live credentials', () => {
  assert.deepEqual(shiprocketConfigStatus({}), {
    configured: true,
    mode: 'dummy',
    missing: []
  });
});

test('shiprocket live mode reports missing live credentials', () => {
  assert.deepEqual(shiprocketConfigStatus({ SHIPROCKET_MODE: 'live' }), {
    configured: false,
    mode: 'live',
    missing: ['SHIPROCKET_EMAIL', 'SHIPROCKET_PASSWORD', 'SHIPROCKET_PICKUP_LOCATION']
  });
  assert.deepEqual(shiprocketConfigStatus({}), {
    configured: true,
    mode: 'dummy',
    missing: []
  });
  assert.deepEqual(shiprocketConfigStatus({
    SHIPROCKET_MODE: 'live',
    SHIPROCKET_EMAIL: 'api@example.com',
    SHIPROCKET_PASSWORD: 'secret',
    SHIPROCKET_PICKUP_LOCATION: 'Primary'
  }), { configured: true, mode: 'live', missing: [] });
});

test('extracts AWB from common Shiprocket assignment responses', () => {
  assert.equal(extractAwbCode({ awb_code: 'AWB1' }), 'AWB1');
  assert.equal(extractAwbCode({ response: { data: { awb_code: 'AWB2' } } }), 'AWB2');
  assert.equal(extractAwbCode({ response: { data: {} } }), null);
});

test('dummy Shiprocket creates safe demo shipment and tracking data', async () => {
  const previousMode = process.env.SHIPROCKET_MODE;
  process.env.SHIPROCKET_MODE = 'dummy';
  try {
    const shipment = await createShipment({ order_id: 'TL-12345678', pickup_location: 'Demo Pickup' });
    assert.equal(shipment.demo, true);
    assert.match(shipment.awb_code, /^DEMOAWB\d{8}$/);
    const tracking = await trackShipment(shipment.awb_code);
    assert.equal(tracking.demo, true);
    assert.equal(tracking.awb, shipment.awb_code);
  } finally {
    if (previousMode === undefined) delete process.env.SHIPROCKET_MODE;
    else process.env.SHIPROCKET_MODE = previousMode;
  }
});

test('dummy Shiprocket returns serviceability courier options', async () => {
  const previousMode = process.env.SHIPROCKET_MODE;
  process.env.SHIPROCKET_MODE = 'dummy';
  try {
    const rates = await getServiceabilityRates({ deliveryPostcode: '452001', weight: 0.5 });
    assert.equal(rates.demo, true);
    assert.equal(rates.delivery_postcode, '452001');
    assert.ok(rates.couriers.length >= 2);
  } finally {
    if (previousMode === undefined) delete process.env.SHIPROCKET_MODE;
    else process.env.SHIPROCKET_MODE = previousMode;
  }
});
