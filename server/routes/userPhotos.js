import express from 'express';
import { authGuard } from '../middleware/authGuard.js';
import { createServiceClient } from '../services/supabase.js';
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

router.get('/', authGuard, asyncHandler(async (req, res) => {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from('user_photos')
    .select('*')
    .eq('user_id', req.user.id)
    .order('created_at', { ascending: false });
  if (error) return fail(res, 400, 'Could not load photos');
  const rows = await Promise.all((data || []).map(async (photo) => {
    const { data: signed } = await supabase.storage.from('user-photos').createSignedUrl(photo.storage_path, 60 * 60 * 24);
    return { ...photo, signed_url: signed?.signedUrl || photo.signed_url };
  }));
  ok(res, rows);
}));

router.post('/', authGuard, asyncHandler(async (req, res) => {
  const { imageBase64, mimeType = 'image/jpeg', label = 'My Photo' } = req.body;
  if (!imageBase64) return fail(res, 400, 'Image is required');

  const supabase = createServiceClient();
  const ext = imageExt(mimeType);
  const path = `tryon/${req.user.id}/${Date.now()}-${Math.random().toString(16).slice(2)}.${ext}`;
  const buffer = Buffer.from(String(imageBase64).replace(/^data:image\/[-+.\w]+;base64,/, ''), 'base64');
  if (!buffer.length) return fail(res, 400, 'Uploaded image is empty');
  const { error: uploadError } = await supabase.storage.from('user-photos').upload(path, buffer, {
    contentType: mimeType
  });
  if (uploadError) return fail(res, 400, uploadError.message);

  const { data: signed } = await supabase.storage.from('user-photos').createSignedUrl(path, 60 * 60 * 24);
  const { data, error } = await supabase
    .from('user_photos')
    .insert({ user_id: req.user.id, storage_path: path, signed_url: signed?.signedUrl, label })
    .select()
    .single();
  if (error) return fail(res, 400, 'Could not save photo');
  ok(res, data, 201);
}));

router.delete('/:id', authGuard, asyncHandler(async (req, res) => {
  const supabase = createServiceClient();
  const { data: photo } = await supabase
    .from('user_photos')
    .select('*')
    .eq('id', req.params.id)
    .eq('user_id', req.user.id)
    .maybeSingle();
  if (!photo) return fail(res, 404, 'Photo not found');

  await supabase.storage.from('user-photos').remove([photo.storage_path]);
  await supabase.from('user_photos').delete().eq('id', photo.id);
  ok(res, { deleted: true });
}));

export default router;
