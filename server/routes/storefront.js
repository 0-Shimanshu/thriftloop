import express from 'express';
import { supabase } from '../services/supabase.js';
import { asyncHandler, fail, ok } from '../utils/http.js';

const router = express.Router();

router.get('/:userId', asyncHandler(async (req, res) => {
  const [{ data: user }, { data: listings }, { data: vouches }, { count: sales }] = await Promise.all([
    supabase.from('users').select('id, email, name, avatar_url, locality, bio, trust_score, verified, created_at').eq('id', req.params.userId).maybeSingle(),
    supabase.from('listings').select('*').eq('seller_id', req.params.userId).eq('status', 'active').order('created_at', { ascending: false }),
    supabase.from('vouches').select('id, note, voucher:users!voucher_id(id, name, avatar_url)').eq('vouchee_id', req.params.userId).limit(8),
    supabase.from('transactions').select('*', { count: 'exact', head: true }).eq('seller_id', req.params.userId).eq('status', 'completed')
  ]);
  if (!user) return fail(res, 404, 'Storefront not found');
  ok(res, { user, listings: listings || [], vouches: vouches || [], total_sales: sales || 0 });
}));

export default router;

