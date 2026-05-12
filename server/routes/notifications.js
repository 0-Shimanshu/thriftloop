import express from 'express';
import { authGuard } from '../middleware/authGuard.js';
import { supabase } from '../services/supabase.js';
import { asyncHandler, ok } from '../utils/http.js';

const router = express.Router();

router.get('/', authGuard, asyncHandler(async (req, res) => {
  const { data } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', req.user.id)
    .order('created_at', { ascending: false })
    .limit(50);
  ok(res, data || []);
}));

router.put('/read-all', authGuard, asyncHandler(async (req, res) => {
  await supabase.from('notifications').update({ read: true }).eq('user_id', req.user.id).eq('read', false);
  ok(res, { updated: true });
}));

router.put('/:id/read', authGuard, asyncHandler(async (req, res) => {
  await supabase.from('notifications').update({ read: true }).eq('id', req.params.id).eq('user_id', req.user.id);
  ok(res, { updated: true });
}));

export default router;

