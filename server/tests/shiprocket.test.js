import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractAwbCode,
  shiprocketConfigStatus
} from '../services/shiprocket.js';

test('shiprocket config status defaults to live mode and reports missing credentials', () => {
  assert.deepEqual(shiprocketConfigStatus({}), {
    configured: false,
    mode: 'live',
    missing: ['SHIPROCKET_EMAIL', 'SHIPROCKET_PASSWORD', 'SHIPROCKET_PICKUP_LOCATION']
  });
});

test('shiprocket live mode reports missing live credentials', () => {
  assert.deepEqual(shiprocketConfigStatus({ SHIPROCKET_MODE: 'live' }), {
    configured: false,
    mode: 'live',
    missing: ['SHIPROCKET_EMAIL', 'SHIPROCKET_PASSWORD', 'SHIPROCKET_PICKUP_LOCATION']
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
