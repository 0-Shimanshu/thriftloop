import { createServiceClient, supabaseAuth } from '../services/supabase.js';
import { profileFromAuthUser } from '../utils/authProfile.js';
import { fail } from '../utils/http.js';

export const authGuard = async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return fail(res, 401, 'Authentication required');
  }

  const token = header.slice('Bearer '.length);
  const { data, error } = await supabaseAuth.auth.getUser(token);

  if (error || !data.user) {
    return fail(res, 401, 'Invalid or expired session');
  }

  req.user = data.user;
  const profileClient = createServiceClient();

  const { data: existingProfile, error: profileError } = await profileClient
    .from('users')
    .select('*')
    .eq('id', data.user.id)
    .maybeSingle();

  if (profileError) {
    return fail(res, 500, 'Could not load user profile');
  }

  let profile = existingProfile;
  if (!profile) {
    if (!data.user.email) {
      return fail(res, 400, 'Authenticated account must include an email address');
    }

    const { data: createdProfile, error: createProfileError } = await profileClient
      .from('users')
      .insert(profileFromAuthUser(data.user))
      .select('*')
      .single();

    if (createProfileError) {
      console.error('Profile sync failed', {
        code: createProfileError.code,
        message: createProfileError.message,
        details: createProfileError.details
      });
      return fail(res, 400, 'Could not sync user profile');
    }

    profile = createdProfile;
  }

  req.profile = profile;
  next();
};

export const optionalAuthGuard = async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return next();

  const token = header.slice('Bearer '.length);
  const { data, error } = await supabaseAuth.auth.getUser(token);
  if (error || !data.user) return next();

  req.user = data.user;
  const profileClient = createServiceClient();
  const { data: profile } = await profileClient
    .from('users')
    .select('*')
    .eq('id', data.user.id)
    .maybeSingle();
  req.profile = profile || null;
  next();
};
