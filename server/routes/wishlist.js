import express from 'express';
import { authGuard } from '../middleware/authGuard.js';
import { createServiceClient, supabase } from '../services/supabase.js';
import { asyncHandler, fail, ok } from '../utils/http.js';

const router = express.Router();

router.get('/', authGuard, asyncHandler(async (req, res) => {
  const { data, error } = await supabase
    .from('wishlists')
    .select('id, created_at, listing:listings(*, seller:users!seller_id(id, name, avatar_url, trust_score, verified))')
    .eq('user_id', req.user.id)
    .order('created_at', { ascending: false });
  if (error) return fail(res, 400, 'Could not load wishlist');
  ok(res, data || []);
}));

router.get('/check/:listingId', authGuard, asyncHandler(async (req, res) => {
  const { data } = await supabase
    .from('wishlists')
    .select('id')
    .eq('user_id', req.user.id)
    .eq('listing_id', req.params.listingId)
    .maybeSingle();
  ok(res, { saved: Boolean(data), id: data?.id || null });
}));

router.post('/:listingId', authGuard, asyncHandler(async (req, res) => {
  const serviceClient = createServiceClient();
  const { data: listing, error: listingError } = await serviceClient
    .from('listings')
    .select('id, seller_id, status')
    .eq('id', req.params.listingId)
    .maybeSingle();
  if (listingError) return fail(res, 400, 'Could not verify listing');
  if (!listing) return fail(res, 404, 'Listing not found');
  if (listing.seller_id === req.user.id) return fail(res, 400, 'You cannot save your own listing');
  if (listing.status !== 'active') return fail(res, 400, 'Only active listings can be saved');

  const { data, error } = await serviceClient
    .from('wishlists')
    .upsert({ user_id: req.user.id, listing_id: req.params.listingId }, { onConflict: 'user_id,listing_id' })
    .select()
    .single();
  if (error) return fail(res, 400, 'Could not save listing');
  ok(res, data, 201);
}));

router.delete('/:listingId', authGuard, asyncHandler(async (req, res) => {
  await supabase
    .from('wishlists')
    .delete()
    .eq('user_id', req.user.id)
    .eq('listing_id', req.params.listingId);
  ok(res, { removed: true });
}));

export default router;
