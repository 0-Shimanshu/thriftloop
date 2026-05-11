import test from 'node:test';
import assert from 'node:assert/strict';
import { MIN_PASSWORD_LENGTH, validateRegistrationInput } from '../utils/authValidation.js';

test('registration requires email password and name', () => {
  assert.deepEqual(validateRegistrationInput({ email: '', password: 'Password123', name: 'Demo' }), {
    ok: false,
    message: 'Email, password, and name are required'
  });
});

test('registration password rule is eight characters', () => {
  assert.equal(MIN_PASSWORD_LENGTH, 8);
  assert.deepEqual(validateRegistrationInput({ email: 'demo@example.com', password: '1234567', name: 'Demo' }), {
    ok: false,
    message: 'Password must be at least 8 characters'
  });
  assert.deepEqual(validateRegistrationInput({ email: 'demo@example.com', password: '12345678', name: 'Demo' }), {
    ok: true
  });
});
