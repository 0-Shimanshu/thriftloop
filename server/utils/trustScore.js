import { supabase } from '../services/supabase.js';

const completedTransactionWeight = 0.5;
const maxCompletedTransactionBonus = 12.5;
const disputePenalty = 2;
const noShowPenalty = 0.5;
const maxVouchBonus = 5;

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const roundScore = (value) => Math.round(value * 100) / 100;

export const calculateTrustScore = ({
  completedTransactions = 0,
  resolvedDisputesAgainst = 0,
  noShowsAgainst = 0,
  vouchesReceived = 0,
  verified = false
} = {}) => {
  const transactionBonus = Math.min(Number(completedTransactions || 0) * completedTransactionWeight, maxCompletedTransactionBonus);
  const vouchBonus = Math.min(Number(vouchesReceived || 0), maxVouchBonus);
  const rawScore = transactionBonus
    - (Number(resolvedDisputesAgainst || 0) * disputePenalty)
    - (Number(noShowsAgainst || 0) * noShowPenalty)
    + vouchBonus
    + (verified ? 1 : 0);

  return roundScore(clamp(rawScore, 0, 5));
};

export const userLostDispute = (dispute, userId) => {
  if (!dispute || dispute.status !== 'resolved') return false;
  if (dispute.admin_decision === 'buyer_wins') return dispute.against === userId;
  if (['seller_wins', 'no_action'].includes(dispute.admin_decision)) return dispute.filed_by === userId;
  if (dispute.admin_decision === 'partial_refund') return dispute.against === userId;
  return false;
};

const countRows = async (query) => {
  const { count, error } = await query;
  if (error) throw new Error(error.message);
  return count || 0;
};

const countNoShowMeetups = async (status, transactionColumn, userId) => {
  const { data, error } = await supabase
    .from('meetups')
    .select(`id, transaction:transactions!inner(${transactionColumn})`)
    .eq('status', status)
    .eq(`transaction.${transactionColumn}`, userId);
  if (error) throw new Error(error.message);
  return (data || []).length;
};

export const recalculateTrustScore = async (userId) => {
  if (!userId) return null;

  const [
    { data: profile, error: profileError },
    completedTransactions,
    totalSales,
    totalSwaps,
    totalRentals,
    disputesFiled,
    disputesAgainst,
    vouchesReceived,
    sellerNoShowsAgainst,
    buyerNoShowsAgainst,
    { data: resolvedDisputes, error: disputesError }
  ] = await Promise.all([
    supabase.from('users').select('id, verified').eq('id', userId).maybeSingle(),
    countRows(supabase.from('transactions').select('*', { count: 'exact', head: true }).eq('status', 'completed').or(`buyer_id.eq.${userId},seller_id.eq.${userId}`)),
    countRows(supabase.from('transactions').select('*', { count: 'exact', head: true }).eq('status', 'completed').eq('type', 'buy').eq('seller_id', userId)),
    countRows(supabase.from('swaps').select('*', { count: 'exact', head: true }).eq('status', 'completed').or(`user_a.eq.${userId},user_b.eq.${userId}`)),
    countRows(supabase.from('rentals').select('*', { count: 'exact', head: true }).eq('status', 'completed').or(`renter_id.eq.${userId},owner_id.eq.${userId}`)),
    countRows(supabase.from('disputes').select('*', { count: 'exact', head: true }).eq('filed_by', userId)),
    countRows(supabase.from('disputes').select('*', { count: 'exact', head: true }).eq('against', userId)),
    countRows(supabase.from('vouches').select('*', { count: 'exact', head: true }).eq('vouchee_id', userId)),
    countNoShowMeetups('seller_noshow', 'seller_id', userId),
    countNoShowMeetups('buyer_noshow', 'buyer_id', userId),
    supabase
      .from('disputes')
      .select('filed_by, against, status, admin_decision')
      .eq('status', 'resolved')
      .or(`filed_by.eq.${userId},against.eq.${userId}`)
  ]);

  if (profileError) throw new Error(profileError.message);
  if (!profile) return null;
  if (disputesError) throw new Error(disputesError.message);

  const resolvedDisputesAgainst = (resolvedDisputes || []).filter((dispute) => userLostDispute(dispute, userId)).length;
  const trustScore = calculateTrustScore({
    completedTransactions,
    resolvedDisputesAgainst,
    noShowsAgainst: sellerNoShowsAgainst + buyerNoShowsAgainst,
    vouchesReceived,
    verified: Boolean(profile.verified)
  });

  const { data, error } = await supabase
    .from('users')
    .update({
      trust_score: trustScore,
      total_sales: totalSales,
      total_swaps: totalSwaps,
      total_rentals: totalRentals,
      disputes_filed: disputesFiled,
      disputes_against: disputesAgainst
    })
    .eq('id', userId)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data;
};

export const recalculateTrustScores = async (userIds = []) => Promise.all(
  [...new Set(userIds.filter(Boolean))].map((userId) => recalculateTrustScore(userId))
);

export const recalculateAllTrustScores = async () => {
  const { data, error } = await supabase.from('users').select('id');
  if (error) throw new Error(error.message);
  return recalculateTrustScores((data || []).map((user) => user.id));
};
