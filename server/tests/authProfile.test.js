import test from 'node:test';
import assert from 'node:assert/strict';
import { isEmailVerified, profileFromAuthUser, profileWithAuthFlags } from '../utils/authProfile.js';

test('email verification is derived from Supabase Auth fields', () => {
  assert.equal(isEmailVerified({}), false);
  assert.equal(isEmailVerified({ email_confirmed_at: '2026-05-18T00:00:00Z' }), true);
  assert.equal(isEmailVerified({ confirmed_at: '2026-05-18T00:00:00Z' }), true);
});

test('profile auth flags do not reuse seller trust badge', () => {
  const profile = profileWithAuthFlags(
    { id: 'user-1', verified: false },
    { email_confirmed_at: '2026-05-18T00:00:00Z', app_metadata: { provider: 'google' } }
  );

  assert.equal(profile.verified, false);
  assert.equal(profile.email_verified, true);
  assert.equal(profile.auth_provider, 'google');
});

test('auth users can be converted into public profile rows', () => {
  const profile = profileFromAuthUser({
    id: 'user-2',
    email: 'new-user@example.com',
    user_metadata: {
      full_name: 'New User',
      picture: 'https://example.com/avatar.png'
    }
  });

  assert.deepEqual(profile, {
    id: 'user-2',
    email: 'new-user@example.com',
    name: 'New User',
    avatar_url: 'https://example.com/avatar.png'
  });
});
