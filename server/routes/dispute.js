import express from 'express';
import { adminGuard } from '../middleware/adminGuard.js';
import { authGuard } from '../middleware/authGuard.js';
import { supabase } from '../services/supabase.js';
import {
  disputeTypes,
  validateDisputeTypeForTransaction,
  validateDisputeWindow
} from '../utils/disputeEligibility.js';
import { maxEvidenceFiles, sanitizeEvidencePaths } from '../utils/disputeEvidence.js';
import { asyncHandler, fail, ok } from '../utils/http.js';
import { refundEscrowForTransaction } from '../utils/refunds.js';
import { recalculateTrustScores } from '../utils/trustScore.js';

const router = express.Router();

const signEvidenceValue = async (value) => {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  const { data, error } = await supabase.storage
    .from('dispute-evidence')
    .createSignedUrl(value, 60 * 60 * 24);
  if (error) return value;
  return data?.signedUrl || value;
};

const hydrateDisputeEvidence = async (dispute) => {
  if (!dispute) return dispute;
  const [filer, defense] = await Promise.all([
    Promise.all((dispute.evidence_filer || []).map(signEvidenceValue)),
    Promise.all((dispute.evidence_defense || []).map(signEvidenceValue))
  ]);
  return {
    ...dispute,
    evidence_filer: filer.filter(Boolean),
    evidence_defense: defense.filter(Boolean)
  };
};

router.post('/', authGuard, asyncHandler(async (req, res) => {
  const { transaction_id, type, description, evidence_photos = [] } = req.body;
  if (!transaction_id || !type || !description) return fail(res, 400, 'transaction_id, type and description are required');
  if (!disputeTypes.includes(type)) return fail(res, 400, 'Invalid dispute type');
  if (String(description).trim().length < 30) return fail(res, 400, 'Dispute reason must be at least 30 characters');
  const evidencePaths = sanitizeEvidencePaths(evidence_photos, req.user.id);
  if (evidencePaths.length === 0) return fail(res, 400, 'At least one evidence photo is required');

  const { data: txn } = await supabase
    .from('transactions')
    .select('*, listing:listings(images, created_at)')
    .eq('id', transaction_id)
    .maybeSingle();
  if (!txn) return fail(res, 404, 'Transaction not found');

  const typeValidation = validateDisputeTypeForTransaction({ type, transaction: txn, userId: req.user.id });
  if (!typeValidation.ok) return fail(res, typeValidation.message === 'Not part of this transaction' ? 403 : 400, typeValidation.message);

  const windowValidation = validateDisputeWindow({ transaction: txn });
  if (!windowValidation.ok) return fail(res, 400, windowValidation.message);

  const { data: existing } = await supabase
    .from('disputes')
    .select('id')
    .eq('transaction_id', transaction_id)
    .neq('status', 'resolved')
    .limit(1);
  if (existing?.length) return fail(res, 409, 'A dispute is already open for this transaction');

  const against = typeValidation.isBuyer ? txn.seller_id : txn.buyer_id;
  const { data, error } = await supabase
    .from('disputes')
    .insert({
      transaction_id,
      type,
      filed_by: req.user.id,
      against,
      description: description.trim().slice(0, 2000),
      evidence_filer: evidencePaths,
      listing_photo: txn.listing?.images?.[0] || null,
      listing_photo_timestamp: txn.listing?.created_at || null,
      complaint_photo_timestamp: new Date().toISOString(),
      status: 'open'
    })
    .select()
    .single();
  if (error) return fail(res, 400, 'Could not file dispute');

  await supabase.from('transactions').update({ status: 'disputed' }).eq('id', transaction_id);
  await supabase.from('notifications').insert({
    user_id: against,
    type: 'dispute_update',
    title: 'Dispute filed',
    content: 'A dispute was filed for your transaction. Add evidence from your order page.',
    metadata: { dispute_id: data.id, transaction_id }
  });
  ok(res, await hydrateDisputeEvidence(data), 201);
}));

router.get('/me', authGuard, asyncHandler(async (req, res) => {
  const { data, error } = await supabase
    .from('disputes')
    .select('*, transaction:transactions(*, listing:listings(id, title, images, price))')
    .or(`filed_by.eq.${req.user.id},against.eq.${req.user.id}`)
    .order('created_at', { ascending: false });
  if (error) return fail(res, 400, 'Could not load disputes');
  ok(res, await Promise.all((data || []).map(hydrateDisputeEvidence)));
}));

router.get('/admin/all', adminGuard, asyncHandler(async (req, res) => {
  let query = supabase
    .from('disputes')
    .select('*, transaction:transactions(*, listing:listings(id, title, images, price, category)), filer:users!filed_by(id, name, avatar_url, trust_score), defendant:users!against(id, name, avatar_url, trust_score)')
    .order('created_at', { ascending: false });
  if (req.query.status) query = query.eq('status', req.query.status);
  const { data, error } = await query;
  if (error) return fail(res, 400, 'Could not load disputes');
  ok(res, await Promise.all((data || []).map(hydrateDisputeEvidence)));
}));

router.get('/:id', authGuard, asyncHandler(async (req, res) => {
  const { data, error } = await supabase
    .from('disputes')
    .select('*, transaction:transactions(*, listing:listings(*)), filer:users!filed_by(id, name, avatar_url), defendant:users!against(id, name, avatar_url)')
    .eq('id', req.params.id)
    .maybeSingle();
  if (error || !data) return fail(res, 404, 'Dispute not found');
  const party = data.filed_by === req.user.id || data.against === req.user.id;
  if (!party && req.profile?.role !== 'admin') return fail(res, 403, 'Forbidden');
  ok(res, await hydrateDisputeEvidence(data));
}));

router.post('/:id/evidence', authGuard, asyncHandler(async (req, res) => {
  const { evidence_photos = [] } = req.body;
  const evidencePaths = sanitizeEvidencePaths(evidence_photos, req.user.id);
  if (evidencePaths.length === 0) return fail(res, 400, 'evidence_photos are required');

  const { data: dispute } = await supabase.from('disputes').select('*').eq('id', req.params.id).maybeSingle();
  if (!dispute) return fail(res, 404, 'Dispute not found');
  const isFiler = dispute.filed_by === req.user.id;
  const isDefense = dispute.against === req.user.id;
  if (!isFiler && !isDefense) return fail(res, 403, 'Forbidden');

  const existing = isFiler ? dispute.evidence_filer || [] : dispute.evidence_defense || [];
  const merged = [...new Set([...existing, ...evidencePaths])].slice(0, maxEvidenceFiles);
  const update = isFiler
    ? { evidence_filer: merged, status: 'under_review' }
    : { evidence_defense: merged, status: 'under_review' };
  const { data, error } = await supabase.from('disputes').update(update).eq('id', req.params.id).select().single();
  if (error) return fail(res, 400, 'Could not update evidence');
  ok(res, await hydrateDisputeEvidence(data));
}));

router.put('/:id/resolve', adminGuard, asyncHandler(async (req, res) => {
  const { admin_decision, admin_notes, refund_amount } = req.body;
  if (!['buyer_wins', 'seller_wins', 'partial_refund', 'no_action'].includes(admin_decision)) {
    return fail(res, 400, 'Invalid admin decision');
  }
  if (!admin_notes || String(admin_notes).trim().length < 12) {
    return fail(res, 400, 'Admin notes are required');
  }

  const { data: dispute } = await supabase.from('disputes').select('*').eq('id', req.params.id).maybeSingle();
  if (!dispute) return fail(res, 404, 'Dispute not found');
  if (dispute.status === 'resolved') return fail(res, 409, 'Dispute is already resolved');

  const { data: txnForValidation } = await supabase
    .from('transactions')
    .select('*')
    .eq('id', dispute.transaction_id)
    .maybeSingle();
  if (!txnForValidation) return fail(res, 404, 'Transaction not found');
  const refund = refund_amount ? Number(refund_amount) : null;
  if (admin_decision === 'partial_refund') {
    if (!refund || refund <= 0) return fail(res, 400, 'Partial refund amount is required');
    if (txnForValidation?.amount && refund >= Number(txnForValidation.amount)) {
      return fail(res, 400, 'Partial refund must be less than transaction amount');
    }
  }

  const escrowStatus = admin_decision === 'buyer_wins'
    ? 'refunded'
    : admin_decision === 'partial_refund'
      ? 'partial_release'
      : 'released';

  let refundUpdate = {};
  if (admin_decision === 'buyer_wins' || admin_decision === 'partial_refund') {
    try {
      ({ update: refundUpdate } = await refundEscrowForTransaction({
        transaction: txnForValidation,
        amount: admin_decision === 'partial_refund' ? refund : txnForValidation?.amount,
        reason: `dispute_${admin_decision}`,
        notes: { dispute_id: dispute.id }
      }));
    } catch (error) {
      return fail(res, error.status || 400, error.message || 'Could not refund payment', error.code);
    }
  }

  const [{ data }] = await Promise.all([
    supabase
      .from('disputes')
      .update({
        admin_decision,
        admin_notes: String(admin_notes).trim().slice(0, 2000),
        refund_amount: refund,
        status: 'resolved',
        resolved_at: new Date().toISOString()
      })
      .eq('id', req.params.id)
      .select()
      .single(),
    supabase.from('transactions').update({
      status: admin_decision === 'buyer_wins' ? 'refunded' : 'completed',
      escrow_status: escrowStatus,
      completed_at: new Date().toISOString(),
      ...refundUpdate
    }).eq('id', dispute.transaction_id)
  ]);

  const { data: txn } = await supabase.from('transactions').select('listing_id').eq('id', dispute.transaction_id).maybeSingle();
  if (admin_decision === 'buyer_wins' && txn?.listing_id) {
    await supabase.from('listings').update({ status: 'active', reserved_for: null, reserved_until: null }).eq('id', txn.listing_id);
  }

  await supabase.from('notifications').insert([
    { user_id: dispute.filed_by, type: 'dispute_update', title: 'Dispute resolved', content: `Decision: ${admin_decision.replace('_', ' ')}`, metadata: { dispute_id: dispute.id } },
    { user_id: dispute.against, type: 'dispute_update', title: 'Dispute resolved', content: `Decision: ${admin_decision.replace('_', ' ')}`, metadata: { dispute_id: dispute.id } }
  ]);

  await recalculateTrustScores([dispute.filed_by, dispute.against]);
  ok(res, data);
}));

export default router;
