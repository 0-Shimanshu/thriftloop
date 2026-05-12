import express from 'express';
import { authGuard } from '../middleware/authGuard.js';
import { createServiceClient } from '../services/supabase.js';
import { asyncHandler, fail, ok } from '../utils/http.js';

const router = express.Router();

const assertParticipant = async (supabase, conversationId, userId) => {
  const { data } = await supabase.from('conversations').select('*').eq('id', conversationId).maybeSingle();
  if (!data) return null;
  return data.participant_a === userId || data.participant_b === userId ? data : false;
};

router.get('/conversations', authGuard, asyncHandler(async (req, res) => {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from('conversations')
    .select('*, listing:listings(id, title, images, price), user_a:users!participant_a(id, name, avatar_url), user_b:users!participant_b(id, name, avatar_url)')
    .or(`participant_a.eq.${req.user.id},participant_b.eq.${req.user.id}`)
    .order('last_message_at', { ascending: false, nullsFirst: false });
  if (error) return fail(res, 400, 'Could not load conversations');
  ok(res, (data || []).map((conversation) => ({
    ...conversation,
    other_user: conversation.participant_a === req.user.id ? conversation.user_b : conversation.user_a
  })));
}));

router.post('/conversations', authGuard, asyncHandler(async (req, res) => {
  const { other_user_id, listing_id = null } = req.body;
  if (!other_user_id) return fail(res, 400, 'other_user_id is required');
  if (other_user_id === req.user.id) return fail(res, 400, 'Cannot chat with yourself');

  const supabase = createServiceClient();
  const { data: otherUser, error: otherUserError } = await supabase
    .from('users')
    .select('id')
    .eq('id', other_user_id)
    .maybeSingle();
  if (otherUserError) return fail(res, 400, 'Could not verify conversation member');
  if (!otherUser) return fail(res, 404, 'Conversation member not found');

  if (listing_id) {
    const { data: listing, error: listingError } = await supabase
      .from('listings')
      .select('id, seller_id')
      .eq('id', listing_id)
      .maybeSingle();
    if (listingError) return fail(res, 400, 'Could not verify listing');
    if (!listing) return fail(res, 404, 'Listing not found');
    if (listing.seller_id !== other_user_id) {
      return fail(res, 400, 'Listing chat must be opened with the seller');
    }
  }

  const [participantA, participantB] = [req.user.id, other_user_id].sort();
  let existingQuery = supabase
    .from('conversations')
    .select('*')
    .or(`and(participant_a.eq.${req.user.id},participant_b.eq.${other_user_id}),and(participant_a.eq.${other_user_id},participant_b.eq.${req.user.id})`);
  existingQuery = listing_id ? existingQuery.eq('listing_id', listing_id) : existingQuery.is('listing_id', null);
  const { data: existing } = await existingQuery.maybeSingle();
  if (existing) return ok(res, existing);

  const { data, error } = await supabase
    .from('conversations')
    .insert({ participant_a: participantA, participant_b: participantB, listing_id })
    .select()
    .single();
  if (error) return fail(res, 400, 'Could not create conversation');
  ok(res, data, 201);
}));

router.get('/conversations/:id/messages', authGuard, asyncHandler(async (req, res) => {
  const supabase = createServiceClient();
  const conversation = await assertParticipant(supabase, req.params.id, req.user.id);
  if (!conversation) return fail(res, conversation === false ? 403 : 404, conversation === false ? 'Forbidden' : 'Conversation not found');

  const { data } = await supabase
    .from('messages')
    .select('*, sender:users!sender_id(id, name, avatar_url)')
    .eq('conversation_id', req.params.id)
    .order('created_at', { ascending: true })
    .limit(100);
  ok(res, data || []);
}));

router.post('/conversations/:id/messages', authGuard, asyncHandler(async (req, res) => {
  const { content } = req.body;
  if (!content?.trim()) return fail(res, 400, 'Message cannot be empty');

  const supabase = createServiceClient();
  const conversation = await assertParticipant(supabase, req.params.id, req.user.id);
  if (!conversation) return fail(res, conversation === false ? 403 : 404, conversation === false ? 'Forbidden' : 'Conversation not found');

  const { data, error } = await supabase
    .from('messages')
    .insert({ conversation_id: req.params.id, sender_id: req.user.id, content: content.trim().slice(0, 1000) })
    .select('*, sender:users!sender_id(id, name, avatar_url)')
    .single();
  if (error) return fail(res, 400, 'Could not send message');
  ok(res, data, 201);
}));

router.put('/conversations/:id/read', authGuard, asyncHandler(async (req, res) => {
  const supabase = createServiceClient();
  const conversation = await assertParticipant(supabase, req.params.id, req.user.id);
  if (!conversation) return fail(res, conversation === false ? 403 : 404, conversation === false ? 'Forbidden' : 'Conversation not found');

  await supabase
    .from('messages')
    .update({ read: true })
    .eq('conversation_id', req.params.id)
    .neq('sender_id', req.user.id);
  ok(res, { read: true });
}));

export default router;
