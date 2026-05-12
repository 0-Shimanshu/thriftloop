import { Clock3, MessageCircle, Search, ShieldCheck, Store } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import PageState from '../components/PageState';
import api from '../lib/api';
import { formatMoney } from '../utils/constants';
import { applyImageFallback } from '../utils/imageFallback';

const MessagesPage = () => {
  const [conversations, setConversations] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const { data } = await api.get('/api/chat/conversations');
      setConversations(data || []);
    } catch (error) {
      setConversations([]);
      setLoadError(error.response?.data?.error?.message || 'Could not load conversations.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return conversations;
    return conversations.filter((conversation) => (
      conversation.other_user?.name?.toLowerCase().includes(term)
      || conversation.listing?.title?.toLowerCase().includes(term)
      || conversation.last_message?.toLowerCase().includes(term)
    ));
  }, [conversations, query]);

  return (
    <main className="messages-page">
      <section className="subpage-hero messages-hero">
        <div className="page-shell subpage-hero-grid">
          <div>
            <h1>Chat inbox</h1>
            <p>Every listing conversation stays tied to the item, seller, and handoff proof trail.</p>
          </div>
          <Link className="secondary-button inverse large" to="/">Browse pieces</Link>
        </div>
      </section>

      <section className="page-shell messages-workspace">
        <div className="messages-toolbar">
          <div>
            <span>Handoff threads</span>
            <strong>{conversations.length} conversations</strong>
          </div>
          <label className="messages-search">
            <Search size={17} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by seller, item, or last message" />
          </label>
        </div>

        <div className="messages-list-panel">
          {loading ? (
            <PageState compact loading title="Loading chat inbox" copy="Opening your listing conversations." />
          ) : loadError ? (
            <PageState compact title="Chat unavailable" copy={loadError} action={<button className="secondary-button small" type="button" onClick={load}>Try again</button>} />
          ) : filtered.length === 0 ? (
            <PageState
              compact
              title={query ? 'No matching conversations' : 'No chats yet'}
              copy={query ? 'Try another name or listing title.' : 'Open any listing and tap Message, or use the chat button on an offer card.'}
              action={<Link className="primary-button small" to="/">Browse marketplace</Link>}
            />
          ) : (
            <div className="message-thread-list">
              {filtered.map((conversation) => (
                <Link className="message-thread-card" key={conversation.id} to={`/chat/${conversation.id}`}>
                  <img
                    src={conversation.listing?.images?.[0]}
                    alt={conversation.listing?.title || 'Conversation listing'}
                    onError={(event) => applyImageFallback(event, conversation.listing?.title || 'Conversation')}
                  />
                  <div className="message-thread-copy">
                    <span><MessageCircle size={14} /> {conversation.other_user?.name || 'Marketplace member'}</span>
                    <strong>{conversation.listing?.title || 'Direct conversation'}</strong>
                    <p>{conversation.last_message || 'No messages yet. Start the thread.'}</p>
                    <small>
                      <Store size={13} /> {conversation.listing ? formatMoney(conversation.listing.price) : 'Listing not attached'}
                      <Clock3 size={13} /> {conversation.last_message_at ? new Date(conversation.last_message_at).toLocaleString() : 'New'}
                    </small>
                  </div>
                  <div className="message-thread-status">
                    <ShieldCheck size={16} />
                    <span>Open</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
};

export default MessagesPage;
