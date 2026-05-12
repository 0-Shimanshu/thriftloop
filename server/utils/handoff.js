import { supabase } from '../services/supabase.js';
import { logSustainability } from './sustainability.js';

export const manualHandoffError = ({ transaction, isAdmin }) => {
  if (!transaction) return 'Transaction not found';
  if (!isAdmin) return 'Only admin can manually confirm handoff';
  if (transaction.status !== 'escrow_held') return 'Handoff cannot be confirmed now';
  if (transaction.delivery_type === 'delivery' && !transaction.delivery_awb) {
    return 'Shipment must be created before delivery handoff can be manually confirmed';
  }
  return '';
};

export const applyHandoffSideEffects = async (transaction) => {
  if (!transaction) return;

  if (transaction.type === 'rental') {
    return;
  }

  if (transaction.type === 'swap') {
    const { data: swap } = await supabase
      .from('swaps')
      .select('id, listing_id_a, listing_id_b, listing_a:listings!listing_id_a(category), listing_b:listings!listing_id_b(category)')
      .eq('transaction_id', transaction.id)
      .maybeSingle();

    if (swap) {
      await Promise.all([
        supabase.from('swaps').update({ status: 'completed' }).eq('id', swap.id),
        supabase.from('listings').update({ status: 'sold' }).in('id', [swap.listing_id_a, swap.listing_id_b]),
        logSustainability(
          transaction.id,
          swap.listing_b?.category || swap.listing_a?.category || transaction.listing?.category || 'tops'
        )
      ]);
      return;
    }
  }

  await Promise.all([
    supabase.from('listings').update({ status: 'sold' }).eq('id', transaction.listing_id),
    logSustainability(transaction.id, transaction.listing?.category || 'tops')
  ]);
};
