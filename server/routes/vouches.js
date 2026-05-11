import express from 'express';
import { authGuard } from '../middleware/authGuard.js';
import { supabase } from '../services/supabase.js';
import { asyncHandler, fail, ok } from '../utils/http.js';
import { recalculateTrustScore } from '../utils/trustScore.js';
import { buildVouchEligibility, cleanVouchNote } from '../utils/vouching.js';

const router = express.Router();

const completedTransactionCount = async (userId) => {
  const { count } = await supabase
    .from('transactions')
    .select('*', { count: 'exact', head: true })
    .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`)
    .eq('status', 'completed');
  return count || 0;
};

const alreadyVouchedFor = async ({ voucherId, voucheeId }) => {
  const { data } = await supabase
    .from('vouches')
    .select('id')
    .eq('voucher_id', voucherId)
    .eq('vouchee_id', voucheeId)
    .maybeSingle();
  return Boolean(data);
};

router.get('/eligibility/:voucheeId', authGuard, asyncHandler(async (req, res) => {
  const { voucheeId } = req.params;
  const { data: vouchee } = await supabase.from('users').select('id').eq('id', voucheeId).maybeSingle();
  if (!vouchee) return fail(res, 404, 'Seller not found');

  const [completedTransactions, alreadyVouched] = await Promise.all([
    completedTransactionCount(req.user.id),
    alreadyVouchedFor({ voucherId: req.user.id, voucheeId })
  ]);

  ok(res, buildVouchEligibility({
    viewerId: req.user.id,
    voucheeId,
    completedTransactions,
    alreadyVouched
  }));
}));

router.post('/', authGuard, asyncHandler(async (req, res) => {
  const { vouchee_id, note } = req.body;
  if (!vouchee_id) return fail(res, 400, 'vouchee_id is required');

  const [completedTransactions, alreadyVouched] = await Promise.all([
    completedTransactionCount(req.user.id),
    alreadyVouchedFor({ voucherId: req.user.id, voucheeId: vouchee_id })
  ]);
  const eligibility = buildVouchEligibility({
    viewerId: req.user.id,
    voucheeId: vouchee_id,
    completedTransactions,
    alreadyVouched
  });
  if (!eligibility.eligible) return fail(res, eligibility.reason.includes('3 completed') ? 403 : 400, eligibility.reason);

  const { data, error } = await supabase
    .from('vouches')
    .insert({ voucher_id: req.user.id, vouchee_id, note: cleanVouchNote(note) })
    .select()
    .single();
  if (error) return fail(res, 400, 'Could not create vouch');

  const updatedProfile = await recalculateTrustScore(vouchee_id);
  ok(res, { ...data, vouchee_trust_score: updatedProfile?.trust_score }, 201);
}));

export default router;
