import test from 'node:test';
import assert from 'node:assert/strict';
import { createQrHash, verifyQrHash } from '../utils/qr.js';

test('creates and verifies one-time QR hashes', () => {
  const hash = createQrHash('txn-1');
  assert.equal(typeof hash, 'string');
  assert.equal(hash.length, 64);
  assert.equal(verifyQrHash(hash, hash), true);
});

test('rejects malformed QR hashes without throwing', () => {
  const hash = createQrHash('txn-2');
  assert.equal(verifyQrHash('short', hash), false);
  assert.equal(verifyQrHash('', hash), false);
  assert.equal(verifyQrHash(hash, ''), false);
});
