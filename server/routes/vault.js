import express from 'express';
import { authGuard } from '../middleware/authGuard.js';
import { supabase } from '../services/supabase.js';
import { asyncHandler, fail, ok } from '../utils/http.js';
import { buildVaultSummary, summarizeTransactionForVault } from '../utils/vaultLedger.js';

const router = express.Router();

router.get('/', authGuard, asyncHandler(async (req, res) => {
  const { data: transactions, error } = await supabase
    .from('transactions')
    .select('*, listing:listings(id, title, images, category)')
    .or(`buyer_id.eq.${req.user.id},seller_id.eq.${req.user.id}`)
    .order('created_at', { ascending: false });

  if (error) return fail(res, 400, 'Could not load vault');

  const userIds = [...new Set((transactions || [])
    .flatMap((txn) => [txn.buyer_id, txn.seller_id])
    .filter((id) => id && id !== req.user.id))];

  const { data: people } = userIds.length
    ? await supabase.from('users').select('id, name, avatar_url').in('id', userIds)
    : { data: [] };
  const peopleById = new Map((people || []).map((person) => [person.id, person]));

  const ledger = (transactions || []).map((txn) => {
    const role = txn.buyer_id === req.user.id ? 'buyer' : 'seller';
    const counterparty = peopleById.get(role === 'buyer' ? txn.seller_id : txn.buyer_id);
    return summarizeTransactionForVault({ transaction: txn, userId: req.user.id, counterparty });
  });

  const summary = buildVaultSummary(ledger);
  ok(res, { summary, ledger });
}));

export default router;
