import test from 'node:test';
import assert from 'node:assert/strict';
import { maxEvidenceFiles, sanitizeEvidencePaths } from '../utils/disputeEvidence.js';

test('dispute evidence paths are scoped to the uploader storage prefix', () => {
  assert.deepEqual(sanitizeEvidencePaths(null, 'user-1'), []);
  assert.deepEqual(sanitizeEvidencePaths(['evidence/user-1/a.jpg'], null), []);
  assert.deepEqual(sanitizeEvidencePaths([
    ' evidence/user-1/a.jpg ',
    'evidence/user-2/b.jpg',
    'https://example.com/signed.jpg',
    'rental-returns/user-1/c.jpg'
  ], 'user-1'), ['evidence/user-1/a.jpg']);
});

test('dispute evidence is capped for compact admin review', () => {
  const paths = Array.from({ length: maxEvidenceFiles + 3 }, (_, index) => `evidence/user-1/${index}.jpg`);
  assert.equal(sanitizeEvidencePaths(paths, 'user-1').length, maxEvidenceFiles);
});
