import { Clock3, MessageCircle, Send, ShieldCheck, Store, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate, useParams } from 'react-router-dom';
import PageState from '../components/PageState';
import { useAuth } from '../context/AuthContext';
import { useMessageSubscription, useTypingPresence } from '../hooks/useRealtime';
import api from '../lib/api';
import { formatMoney } from '../utils/constants';
import { applyImageFallback } from '../utils/imageFallback';

const mergeMessage = (items, message) => {
  if (!message?.id) return items;
  const index = items.findIndex((item) => item.id === message.id);
  if (index === -1) return [...items, message];
  const next = [...items];
  next[index] = { ...next[index], ...message };
  return next;
};

const ChatPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const [convo, setConvo] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const endRef = useRef(null);
  const chatUser = profile || user;
  const { typingUsers, notifyTyping, clearTyping } = useTypingPresence(id, chatUser);

  const markRead = useCallback(() => {
    api.put(`/api/chat/conversations/${id}/read`).catch(() => {});
  }, [id]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [{ data: conversations }, { data: rows }] = await Promise.all([
        api.get('/api/chat/conversations'),
        api.get(`/api/chat/conversations/${id}/messages`)
      ]);
      setConvo((conversations || []).find((item) => item.id === id));
      setMessages(rows || []);
      markRead();
    } catch {
      setConvo(null);
      setMessages([]);
      setLoadError('Could not load this conversation.');
    } finally {
      setLoading(false);
    }
  }, [id, markRead]);

  useEffect(() => {
    load();
  }, [load]);

  useMessageSubscription(id, (message, eventType) => {
    setMessages((current) => mergeMessage(current, message));
    if (eventType === 'INSERT' && message.sender_id !== user?.id) markRead();
  });

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const send = async (event) => {
    event.preventDefault();
    if (!input.trim()) return;
    const content = input.trim();
    const tempId = `temp-${Date.now()}`;
    const optimistic = {
      id: tempId,
      conversation_id: id,
      sender_id: user?.id,
      content,
      read: false,
      pending: true,
      created_at: new Date().toISOString()
    };
    setInput('');
    clearTyping();
    setMessages((current) => [...current, optimistic]);
    try {
      const { data } = await api.post(`/api/chat/conversations/${id}/messages`, { content });
      setMessages((current) => current.map((item) => item.id === tempId ? data : item));
    } catch {
      setMessages((current) => current.filter((item) => item.id !== tempId));
      setInput(content);
      toast.error('Message could not be sent');
    }
  };

  const onInputChange = (event) => {
    const next = event.target.value;
    setInput(next);
    if (next.trim()) notifyTyping();
    else clearTyping();
  };

  const lastOwnMessageId = [...messages].reverse().find((message) => message.sender_id === user?.id)?.id;
  const closeChat = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate('/chat');
  };

  if (loading) {
    return (
      <main className="page-shell state-shell">
        <PageState loading title="Loading conversation" copy="Opening the listing thread and recent messages." />
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="page-shell state-shell">
        <PageState
          title="Conversation unavailable"
          copy={loadError}
          action={(
            <div className="state-action-row">
              <button type="button" className="secondary-button small" onClick={load}>Retry</button>
              <Link className="primary-button small" to="/">Back to marketplace</Link>
            </div>
          )}
        />
      </main>
    );
  }

  return (
    <main className="chat-popup-page">
      <button type="button" className="chat-popup-backdrop" aria-label="Close chat" onClick={closeChat} />
      <section className="chat-page chat-shell chat-popup" role="dialog" aria-modal="true" aria-label="Listing chat">
        <header className="chat-header">
          <div className="chat-title-row">
            <div>
              <span>Message thread</span>
              <strong>{convo?.other_user?.name || 'Conversation'}</strong>
            </div>
            <button type="button" className="chat-close-button" onClick={closeChat} aria-label="Close chat">
              <X size={18} />
            </button>
          </div>
          {convo?.listing && (
            <Link className="chat-listing-card" to={`/listing/${convo.listing.id}`}>
              <img src={convo.listing.images?.[0]} alt={convo.listing.title || 'Listing'} onError={(event) => applyImageFallback(event, convo.listing.title)} />
              <div>
                <span>Listing conversation</span>
                <strong>{convo.listing.title}</strong>
                <small>{formatMoney(convo.listing.price)} - Grade {convo.listing.condition || '-'}</small>
              </div>
            </Link>
          )}
          <div className="chat-context-strip">
            <span><ShieldCheck size={15} /> Protected</span>
            <span><Store size={15} /> Linked item</span>
            <span><Clock3 size={15} /> Saved history</span>
          </div>
        </header>
        <section className="message-list">
          {messages.length === 0 && (
            <div className="chat-empty-state">
              <MessageCircle size={34} />
              <strong>Start the handoff thread</strong>
              <span>Ask about fit, condition, pickup, delivery, or the final price before moving to checkout.</span>
              <small><ShieldCheck size={14} /> Keep agreements in chat so disputes have context.</small>
            </div>
          )}
          {messages.map((message) => (
            <div key={message.id} className={`message ${message.sender_id === user?.id ? 'mine' : ''}`}>
              <p>{message.content}</p>
              <small>
                {new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                {message.sender_id === user?.id && message.id === lastOwnMessageId && (
                  <span> - {message.pending ? 'Sending' : message.read ? 'Read' : 'Sent'}</span>
                )}
              </small>
            </div>
          ))}
          {typingUsers.length > 0 && <div className="typing-indicator">{typingUsers.join(', ')} typing...</div>}
          <div ref={endRef} />
        </section>
        <form className="chat-input" onSubmit={send}>
          <input value={input} onChange={onInputChange} maxLength="600" placeholder="Write a message..." />
          <button className="primary-button" disabled={!input.trim()} aria-label="Send message"><Send size={17} /></button>
        </form>
      </section>
    </main>
  );
};

export default ChatPage;
