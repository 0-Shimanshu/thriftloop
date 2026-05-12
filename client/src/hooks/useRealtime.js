import { useCallback, useEffect, useRef, useState } from 'react';
import supabase from '../lib/supabaseClient';

export const useMessageSubscription = (conversationId, onMessage) => {
  const handlerRef = useRef(onMessage);

  useEffect(() => {
    handlerRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    if (!conversationId) return undefined;
    const channel = supabase
      .channel(`messages:${conversationId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `conversation_id=eq.${conversationId}`
      }, (payload) => handlerRef.current?.(payload.new, 'INSERT'))
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'messages',
        filter: `conversation_id=eq.${conversationId}`
      }, (payload) => handlerRef.current?.(payload.new, 'UPDATE'))
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, [conversationId]);
};

const typingNamesFromPresenceState = (state, currentUserId) => {
  const presences = Object.values(state || {}).flat();
  return [...new Set(
    presences
      .filter((presence) => presence?.typing && presence.user_id !== currentUserId)
      .map((presence) => presence.name || 'Someone')
  )];
};

export const useTypingPresence = (conversationId, currentUser) => {
  const [typingUsers, setTypingUsers] = useState([]);
  const channelRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => {
    if (!conversationId || !currentUser?.id) {
      setTypingUsers([]);
      return undefined;
    }

    const channel = supabase.channel(`typing:${conversationId}`, {
      config: { presence: { key: currentUser.id } }
    });
    channelRef.current = channel;

    channel
      .on('presence', { event: 'sync' }, () => {
        setTypingUsers(typingNamesFromPresenceState(channel.presenceState(), currentUser.id));
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            user_id: currentUser.id,
            name: currentUser.name || currentUser.email || 'User',
            typing: false,
            online_at: new Date().toISOString()
          });
        }
      });

    return () => {
      clearTimeout(timerRef.current);
      channel.untrack().catch(() => {});
      supabase.removeChannel(channel);
      channelRef.current = null;
      setTypingUsers([]);
    };
  }, [conversationId, currentUser?.email, currentUser?.id, currentUser?.name]);

  const setTyping = useCallback((typing) => {
    if (!channelRef.current || !currentUser?.id) return;
    channelRef.current.track({
      user_id: currentUser.id,
      name: currentUser.name || currentUser.email || 'User',
      typing,
      online_at: new Date().toISOString()
    });
  }, [currentUser?.email, currentUser?.id, currentUser?.name]);

  const notifyTyping = useCallback(() => {
    setTyping(true);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setTyping(false), 2500);
  }, [setTyping]);

  const clearTyping = useCallback(() => {
    clearTimeout(timerRef.current);
    setTyping(false);
  }, [setTyping]);

  return { typingUsers, notifyTyping, clearTyping };
};
