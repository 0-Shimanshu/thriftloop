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
  if (normalized.includes('gif')) return 'gif';
  return normalized.split('/')[1]?.replace(/[^a-z0-9]/g, '') || 'jpg';
};

const uploadBase64 = async ({ bucket, root, userId, imageBase64, mimeType = 'image/jpeg' }) => {
  const storageClient = createServiceClient();
  const ext = imageExt(mimeType);
  const path = `${root}/${userId}/${Date.now()}-${Math.random().toString(16).slice(2)}.${ext}`;
  const base64 = String(imageBase64).replace(/^data:image\/[-+.\w]+;base64,/, '');
  const buffer = Buffer.from(base64, 'base64');
  if (!buffer.length) throw new AppError(400, 'Uploaded image is empty');
  const { error } = await storageClient.storage.from(bucket).upload(path, buffer, { contentType: mimeType });
  if (error) throw new AppError(400, error.message);
  return { path, storageClient };
};

router.post('/listing-image', authGuard, asyncHandler(async (req, res) => {
  const { imageBase64, mimeType } = req.body;
  if (!imageBase64) return fail(res, 400, 'imageBase64 is required');

  const { path, storageClient } = await uploadBase64({
    bucket: 'listing-images',
    root: 'listings',
    userId: req.user.id,
    imageBase64,
    mimeType
  });
  const { data } = storageClient.storage.from('listing-images').getPublicUrl(path);
  ok(res, { url: data.publicUrl, path });
}));

router.post('/dispute-evidence', authGuard, asyncHandler(async (req, res) => {
  const { imageBase64, mimeType } = req.body;
  if (!imageBase64) return fail(res, 400, 'imageBase64 is required');

  const { path, storageClient } = await uploadBase64({
    bucket: 'dispute-evidence',
    root: 'evidence',
    userId: req.user.id,
    imageBase64,
    mimeType
  });
  const { data, error } = await storageClient.storage.from('dispute-evidence').createSignedUrl(path, 60 * 60 * 24);
  if (error) return fail(res, 400, error.message);
  ok(res, { url: data?.signedUrl, path });
}));

router.post('/rental-return', authGuard, asyncHandler(async (req, res) => {
  const { imageBase64, mimeType } = req.body;
  if (!imageBase64) return fail(res, 400, 'imageBase64 is required');

  const { path, storageClient } = await uploadBase64({
    bucket: 'dispute-evidence',
    root: 'rental-returns',
    userId: req.user.id,
    imageBase64,
    mimeType
  });
  const { data, error } = await storageClient.storage.from('dispute-evidence').createSignedUrl(path, 60 * 60 * 24);
  if (error) return fail(res, 400, error.message);
  ok(res, { url: data?.signedUrl, path });
}));

export default router;
