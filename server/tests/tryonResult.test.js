import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeSignedTryOnUrl, savedTryOnPhotoAccessError } from '../utils/tryonResult.js';

test('try-on result prefers freshly signed storage URL over stale stored URL', () => {
  const result = mergeSignedTryOnUrl({
    id: 'tryon-1',
    result_path: 'results/user/old.jpg',
    result_url: 'https://old.example.com/signed'
  }, 'https://new.example.com/signed');

  assert.equal(result.result_url, 'https://new.example.com/signed');
});

test('try-on result keeps stored URL as fallback when signing fails', () => {
  const result = mergeSignedTryOnUrl({
    id: 'tryon-1',
    result_url: 'https://old.example.com/signed'
  }, null);

  assert.equal(result.result_url, 'https://old.example.com/signed');
});

test('saved try-on photos must belong to the current user', () => {
  assert.equal(savedTryOnPhotoAccessError({ requestedPath: '' }), '');
  assert.equal(savedTryOnPhotoAccessError({
    requestedPath: 'user-a/photo.jpg',
    savedPhoto: { storage_path: 'user-a/photo.jpg' }
  }), '');
  assert.equal(
    savedTryOnPhotoAccessError({ requestedPath: 'user-b/photo.jpg', savedPhoto: null }),
    'Saved try-on photo was not found for this user'
  );
  assert.equal(
    savedTryOnPhotoAccessError({
      requestedPath: 'user-b/photo.jpg',
      savedPhoto: { storage_path: 'user-a/photo.jpg' }
    }),
    'Saved try-on photo was not found for this user'
  );
});
