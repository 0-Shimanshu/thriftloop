export const isEmailVerified = (authUser = {}) => Boolean(
  authUser.email_confirmed_at || authUser.confirmed_at
);

export const profileFromAuthUser = (authUser = {}) => {
  const metadata = authUser.user_metadata || {};
  const email = authUser.email || '';
  const name = metadata.full_name || metadata.name || email.split('@')[0] || 'ThriftLoop user';

  return {
    id: authUser.id,
    email,
    name,
    avatar_url: metadata.avatar_url || metadata.picture || null
  };
};

export const profileWithAuthFlags = (profile, authUser) => {
  if (!profile) return profile;
  return {
    ...profile,
    email_verified: isEmailVerified(authUser),
    auth_provider: authUser?.app_metadata?.provider || 'email'
  };
};
