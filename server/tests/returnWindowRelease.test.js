import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultReleaseIntervalMs, parseReleaseInterval } from '../jobs/returnWindowRelease.js';

test('return-window release interval uses a safe default', () => {
  assert.equal(parseReleaseInterval(undefined), defaultReleaseIntervalMs);
  assert.equal(parseReleaseInterval('not-a-number'), defaultReleaseIntervalMs);
});

test('return-window release interval can be disabled or clamped', () => {
  assert.equal(parseReleaseInterval('0'), 0);
  assert.equal(parseReleaseInterval('-1'), 0);
  assert.equal(parseReleaseInterval('1000'), 10_000);
  assert.equal(parseReleaseInterval('30000'), 30_000);
});
