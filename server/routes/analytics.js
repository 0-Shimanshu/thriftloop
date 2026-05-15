import express from 'express';
import { authGuard } from '../middleware/authGuard.js';
import { supabase } from '../services/supabase.js';
import { asyncHandler, ok } from '../utils/http.js';
import { buildSellerAnalytics } from '../utils/sellerAnalytics.js';

const router = express.Router();

router.get('/seller', authGuard, asyncHandler(async (req, res) => {
  const [{ data: listings }, { data: transactions }, { data: disputes }] = await Promise.all([
    supabase.from('listings').select('*').eq('seller_id', req.user.id),
    supabase.from('transactions').select('*, listing:listings(created_at)').eq('seller_id', req.user.id),
    supabase.from('disputes').select('*').eq('against', req.user.id).neq('status', 'resolved')
  ]);

  ok(res, buildSellerAnalytics({ listings: listings || [], transactions: transactions || [], disputes: disputes || [] }));
}));

router.get('/sustainability', authGuard, asyncHandler(async (req, res) => {
  const { data: transactions } = await supabase
    .from('transactions')
    .select('id')
    .or(`buyer_id.eq.${req.user.id},seller_id.eq.${req.user.id}`)
    .eq('status', 'completed');
  const ids = (transactions || []).map((txn) => txn.id);
  if (!ids.length) return ok(res, { co2_saved: 0, water_saved: 0, transactions: 0 });

  const { data } = await supabase.from('sustainability_log').select('*').in('transaction_id', ids);
  ok(res, {
    co2_saved: (data || []).reduce((sum, row) => sum + Number(row.co2_saved_kg || 0), 0),
    water_saved: (data || []).reduce((sum, row) => sum + Number(row.water_saved_l || 0), 0),
    transactions: ids.length
  });
}));

export default router;
