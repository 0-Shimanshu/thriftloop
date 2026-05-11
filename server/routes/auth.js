import express from 'express';
import { authGuard } from '../middleware/authGuard.js';
import { createServiceClient } from '../services/supabase.js';
import { profileFromAuthUser, profileWithAuthFlags } from '../utils/authProfile.js';
import { validateRegistrationInput } from '../utils/authValidation.js';
import { cleanDeliveryAddress } from '../utils/deliveryAddress.js';
import { AppError, asyncHandler, fail, ok } from '../utils/http.js';

const router = express.Router();

const imageExt = (mimeType = 'image/jpeg') => {
  const normalized = String(mimeType).toLowerCase();
  if (!normalized.startsWith('image/')) throw new AppError(400, 'Only image uploads are allowed');
  if (normalized.includes('jpeg')) return 'jpg';
  if (normalized.includes('png')) return 'png';
  if (normalized.includes('webp')) return 'webp';
  return normalized.split('/')[1]?.replace(/[^a-z0-9]/g, '') || 'jpg';
};

router.post('/register', asyncHandler(async (req, res) => {
  const { email, password, name, locality } = req.body;
  const validation = validateRegistrationInput({ email, password, name });
  if (!validation.ok) return fail(res, 400, validation.message);

  const adminClient = createServiceClient();
  const { data: created, error: authError } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true
  });
  if (authError) return fail(res, 400, authError.message);

  const { data: profile, error: profileError } = await adminClient
    .from('users')
    .insert({ id: created.user.id, email, name, locality: locality || null })
    .select()
    .single();

  if (profileError) {
    await adminClient.auth.admin.deleteUser(created.user.id);
    return fail(res, 500, 'Could not create profile');
  }

  const sessionClient = createServiceClient();
  const { data: sessionData, error: sessionError } = await sessionClient.auth.signInWithPassword({ email, password });
  if (sessionError) return fail(res, 500, 'Account created, but login failed');

  ok(res, { user: profileWithAuthFlags(profile, sessionData.user || created.user), session: sessionData.session }, 201);
}));

router.post('/login', asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return fail(res, 400, 'Email and password are required');

  const sessionClient = createServiceClient();
  const { data, error } = await sessionClient.auth.signInWithPassword({ email, password });
  if (error) return fail(res, 401, 'Invalid email or password');

  const profileClient = createServiceClient();
  const { data: profile } = await profileClient.from('users').select('*').eq('id', data.user.id).single();
  ok(res, { user: profileWithAuthFlags(profile, data.user), session: data.session });
}));

router.post('/sync-profile', authGuard, asyncHandler(async (req, res) => {
  if (!req.user.email) return fail(res, 400, 'OAuth account must include an email address');

  const authProfile = profileFromAuthUser(req.user);
  const profileClient = createServiceClient();
  const { data: existing, error: existingError } = await profileClient
    .from('users')
    .select('*')
    .eq('id', req.user.id)
    .maybeSingle();
  if (existingError) return fail(res, 400, 'Could not load profile');

  if (existing) {
    const { data, error } = await profileClient
      .from('users')
      .update({
        email: authProfile.email,
        avatar_url: existing.avatar_url || authProfile.avatar_url
      })
      .eq('id', req.user.id)
      .select()
      .single();
    if (error) return fail(res, 400, 'Could not sync profile');
    return ok(res, profileWithAuthFlags(data, req.user));
  }

  const { data, error } = await profileClient
    .from('users')
    .insert(authProfile)
    .select()
    .single();
  if (error) return fail(res, 400, 'Could not create OAuth profile');
  ok(res, profileWithAuthFlags(data, req.user), 201);
}));

router.get('/me', authGuard, asyncHandler(async (req, res) => {
  const profileClient = createServiceClient();
  const { data: profile, error } = await profileClient
    .from('users')
    .select('*, user_photos(id, storage_path, signed_url, label, created_at)')
    .eq('id', req.user.id)
    .single();
  if (error) return fail(res, 404, 'Profile not found');
  ok(res, profileWithAuthFlags(profile, req.user));
}));

router.put('/profile', authGuard, asyncHandler(async (req, res) => {
  const allowed = ['name', 'locality', 'bio', 'style_prefs'];
  const updates = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }
  if (req.body.delivery_address !== undefined) {
    const { cleaned, missing, invalid } = cleanDeliveryAddress(req.body.delivery_address);
    if (missing.length) return fail(res, 400, `Missing delivery fields: ${missing.join(', ')}`);
    if (invalid.length) return fail(res, 400, `Invalid delivery fields: ${invalid.join(', ')}`);
    updates.delivery_address = cleaned;
  }

  const profileClient = createServiceClient();
  const { data, error } = await profileClient
    .from('users')
    .update(updates)
    .eq('id', req.user.id)
    .select()
    .single();
  if (error) return fail(res, 400, 'Could not update profile');
  ok(res, profileWithAuthFlags(data, req.user));
}));

router.post('/avatar', authGuard, asyncHandler(async (req, res) => {
  const { imageBase64, mimeType = 'image/jpeg' } = req.body;
  if (!imageBase64) return fail(res, 400, 'Image is required');

  const ext = imageExt(mimeType);
  const path = `${req.user.id}/avatar.${ext}`;
  const buffer = Buffer.from(String(imageBase64).replace(/^data:image\/[-+.\w]+;base64,/, ''), 'base64');
  if (!buffer.length) return fail(res, 400, 'Uploaded image is empty');

  const profileClient = createServiceClient();
  const { error: uploadError } = await profileClient.storage.from('user-avatars').upload(path, buffer, {
    contentType: mimeType,
    upsert: true
  });
  if (uploadError) return fail(res, 400, uploadError.message);

  const { data: publicData } = profileClient.storage.from('user-avatars').getPublicUrl(path);
  const { data, error } = await profileClient
    .from('users')
    .update({ avatar_url: publicData.publicUrl })
    .eq('id', req.user.id)
    .select()
    .single();
  if (error) return fail(res, 400, 'Could not update avatar');
  ok(res, profileWithAuthFlags(data, req.user));
}));

router.post('/logout', authGuard, asyncHandler(async (req, res) => {
  ok(res, { message: 'Logged out' });
}));

export default router;
