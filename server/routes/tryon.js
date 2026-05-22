import express from 'express';
import { createClient } from '@supabase/supabase-js';
import { authGuard } from '../middleware/authGuard.js';
import { callTryOnApi, getTryOnProvider, uploadTryOnResult } from '../services/tryon.js';
import { supabase } from '../services/supabase.js';
import { asyncHandler, fail, ok } from '../utils/http.js';
import { hydrateTryOnResult, hydrateTryOnResults, savedTryOnPhotoAccessError } from '../utils/tryonResult.js';

const router = express.Router();

const userScopedSupabase = (req) => createClient(
  process.env.SUPABASE_URL || '',
  process.env.SUPABASE_ANON_KEY || '',
  {
    global: {
      headers: {
        Authorization: req.headers.authorization || ''
      }
    },
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  }
);

router.get('/history', authGuard, asyncHandler(async (req, res) => {
  const { data } = await supabase
    .from('tryon_results')
    .select('*, listing:listings(id, title, images, price)')
    .eq('user_id', req.user.id)
    .order('created_at', { ascending: false });
  ok(res, await hydrateTryOnResults(data || []));
}));

router.post('/', authGuard, asyncHandler(async (req, res) => {
  const { listing_id, user_photo_path, user_photo_base64 } = req.body;
  if (!listing_id) return fail(res, 400, 'listing_id is required');
  if (!user_photo_path && !user_photo_base64) return fail(res, 400, 'Choose or upload a try-on photo');

  const { data: listing } = await supabase.from('listings').select('id, images').eq('id', listing_id).maybeSingle();
  if (!listing?.images?.[0]) return fail(res, 404, 'Listing image not found');

  let savedPhoto = null;
  if (user_photo_path) {
    const { data: ownedPhoto } = await supabase
      .from('user_photos')
      .select('storage_path')
      .eq('user_id', req.user.id)
      .eq('storage_path', user_photo_path)
      .maybeSingle();
    savedPhoto = ownedPhoto;
    const photoAccessError = savedTryOnPhotoAccessError({ requestedPath: user_photo_path, savedPhoto });
    if (photoAccessError) return fail(res, 403, photoAccessError);
  }

  const photoKey = user_photo_path || `upload:${Date.now()}`;
  const { data: cached } = await supabase
    .from('tryon_results')
    .select('*')
    .eq('user_id', req.user.id)
    .eq('listing_id', listing_id)
    .eq('user_photo_path', photoKey)
    .maybeSingle();
  const liveProviderConfigured = !getTryOnProvider().is_mock;
  if (cached && (!liveProviderConfigured || !cached.is_mock)) {
    return ok(res, { ...await hydrateTryOnResult(cached), cached: true });
  }

  let personBase64 = user_photo_base64;
  let storedPhotoPath = user_photo_path;
  if (!personBase64 && user_photo_path) {
    const { data, error } = await supabase.storage.from('user-photos').download(user_photo_path);
    if (error) return fail(res, 400, 'Could not load saved photo');
    personBase64 = Buffer.from(await data.arrayBuffer()).toString('base64');
  }
  if (!storedPhotoPath && user_photo_base64) {
    storedPhotoPath = `tryon/${req.user.id}/${Date.now()}.jpg`;
    await supabase.storage.from('user-photos').upload(storedPhotoPath, Buffer.from(String(user_photo_base64).replace(/^data:image\/\w+;base64,/, ''), 'base64'), { contentType: 'image/jpeg' });
    await supabase.from('user_photos').insert({ user_id: req.user.id, storage_path: storedPhotoPath, label: 'Try-on upload' });
  }

  const tryOnResult = await callTryOnApi({ clothingUrl: listing.images[0], personBase64 });
  const stored = await uploadTryOnResult({ userId: req.user.id, buffer: tryOnResult.buffer });
  const providerFallback = tryOnResult.is_mock && String(tryOnResult.provider || '').includes('fallback');
  if (providerFallback) {
    return ok(res, {
      id: null,
      listing_id,
      user_photo_path: storedPhotoPath,
      result_path: stored.storage_path,
      result_url: stored.result_url,
      provider: tryOnResult.provider,
      provider_error: tryOnResult.provider_error,
      is_mock: true,
      cached: false,
      transient: true,
      preview_only: true
    });
  }

  const insertPayload = {
    user_id: req.user.id,
    listing_id,
    user_photo_path: storedPhotoPath,
    result_path: stored.storage_path,
    result_url: stored.result_url,
    provider: tryOnResult.provider,
    is_mock: tryOnResult.is_mock
  };
  const userDb = userScopedSupabase(req);
  let { data, error } = await userDb
    .from('tryon_results')
    .insert(insertPayload)
    .select()
    .single();

  if (error && /provider|is_mock/i.test(error.message || '')) {
    console.warn(`Retrying try-on result save without provider metadata: ${error.message}`);
    const { provider, is_mock, ...legacyPayload } = insertPayload;
    ({ data, error } = await userDb
      .from('tryon_results')
      .insert(legacyPayload)
      .select()
      .single());
  }

  if (error) {
    console.warn(`Try-on result save failed: ${error.message}`);
    return ok(res, {
      id: null,
      listing_id,
      user_photo_path: storedPhotoPath,
      result_path: stored.storage_path,
      result_url: stored.result_url,
      provider: tryOnResult.provider,
      provider_error: tryOnResult.provider_error,
      is_mock: tryOnResult.is_mock,
      cached: false,
      transient: true
    });
  }
  const hydrated = await hydrateTryOnResult(data);
  ok(res, {
    ...hydrated,
    provider: hydrated.provider || tryOnResult.provider,
    provider_error: tryOnResult.provider_error,
    is_mock: hydrated.is_mock ?? tryOnResult.is_mock,
    cached: false
  });
}));

router.put('/:id/feedback', authGuard, asyncHandler(async (req, res) => {
  const { fit_feedback } = req.body;
  if (!['fits_well', 'too_big', 'too_small'].includes(fit_feedback)) return fail(res, 400, 'Invalid fit feedback');
  const { data, error } = await userScopedSupabase(req)
    .from('tryon_results')
    .update({ fit_feedback })
    .eq('id', req.params.id)
    .eq('user_id', req.user.id)
    .select()
    .single();
  if (error) return fail(res, 400, 'Could not save feedback');
  ok(res, await hydrateTryOnResult(data));
}));

export default router;
