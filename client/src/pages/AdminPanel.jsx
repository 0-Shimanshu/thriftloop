import { CheckCircle2, Clock3, PackageSearch, ShieldAlert, UsersRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useSearchParams } from 'react-router-dom';
import PageState from '../components/PageState';
import api from '../lib/api';
import { formatMoney } from '../utils/constants';
import { applyImageFallback } from '../utils/imageFallback';

const decisionOptions = [
  ['buyer_wins', 'Refund buyer'],
  ['seller_wins', 'Release to seller'],
  ['partial_refund', 'Partial refund'],
  ['no_action', 'No action']
];

const adminTabs = [
  ['overview', 'Overview'],
  ['disputes', 'Disputes'],
  ['trust', 'Trust review'],
  ['listings', 'Listings'],
  ['noshow', 'No-shows']
];

const DisputeReviewCard = ({ dispute, onResolve }) => {
  const transaction = dispute.transaction || {};
  const [form, setForm] = useState({ admin_decision: 'partial_refund', refund_amount: '', admin_notes: '' });
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (form.admin_notes.trim().length < 12) return toast.error('Add review notes before resolving');
    if (form.admin_decision === 'partial_refund') {
      const refund = Number(form.refund_amount);
      if (!refund || refund <= 0) return toast.error('Add a valid partial refund amount');
      if (refund >= Number(transaction.amount || 0)) return toast.error('Partial refund must be less than transaction amount');
    }

    setBusy(true);
    try {
      await onResolve(dispute.id, {
        admin_decision: form.admin_decision,
        admin_notes: form.admin_notes,
        ...(form.admin_decision === 'partial_refund' && { refund_amount: Number(form.refund_amount) })
      });
    } finally {
      setBusy(false);
    }
  };

  const evidenceGroups = [
    ['Listing proof', [dispute.listing_photo].filter(Boolean)],
    ['Filer proof', dispute.evidence_filer || []],
    ['Defense proof', dispute.evidence_defense || []]
  ];

  return (
    <article className="dispute-review-card">
      <div className="dispute-review-head">
        <div>
          <span className="badge warn">{dispute.status.replaceAll('_', ' ')}</span>
          <h2>{dispute.type.replaceAll('_', ' ')}</h2>
          <p>{transaction.listing?.title || 'Transaction item'} - {formatMoney(transaction.amount)}</p>
        </div>
        <div className="dispute-parties">
          <span>Filed by <strong>{dispute.filer?.name || 'User'}</strong></span>
          <span>Against <strong>{dispute.defendant?.name || 'User'}</strong></span>
        </div>
      </div>

      <div className="case-description">
        <ShieldAlert size={18} />
        <pre>{dispute.description}</pre>
      </div>

      <div className="dispute-review-grid">
        {evidenceGroups.map(([label, items]) => (
          <section key={label} className="evidence-column">
            <h3>{label}</h3>
            {items.length > 0 ? (
              <div className="evidence-grid large">
                {items.slice(0, 6).map((url) => (
                  <img key={url} src={url} alt={label} onError={(event) => applyImageFallback(event, label)} />
                ))}
              </div>
            ) : (
              <p className="muted">No evidence submitted.</p>
            )}
          </section>
        ))}
      </div>

      {dispute.status === 'resolved' ? (
        <div className="resolution-summary">
          <strong>Decision: {dispute.admin_decision?.replaceAll('_', ' ')}</strong>
          <p>{dispute.admin_notes || 'No notes added.'}</p>
          {dispute.refund_amount && <span>Refund: {formatMoney(dispute.refund_amount)}</span>}
        </div>
      ) : (
        <form className="admin-resolution-form" onSubmit={submit}>
          <div className="decision-grid">
            <label>Outcome
              <select value={form.admin_decision} onChange={(event) => setForm({ ...form, admin_decision: event.target.value })}>
                {decisionOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label>Refund amount
              <input type="number" min="1" max={Math.max(1, Number(transaction.amount || 1) - 1)} disabled={form.admin_decision !== 'partial_refund'} value={form.refund_amount} onChange={(event) => setForm({ ...form, refund_amount: event.target.value })} placeholder="Only for partial refund" />
            </label>
          </div>
          <label>Admin notes
            <textarea rows="3" value={form.admin_notes} onChange={(event) => setForm({ ...form, admin_notes: event.target.value })} placeholder="Explain the evidence reviewed and why this outcome is correct." />
          </label>
          <button className="primary-button" disabled={busy}>{busy ? 'Resolving...' : 'Resolve dispute'}</button>
        </form>
      )}
    </article>
  );
};

const AdminPanel = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [listings, setListings] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [noshow, setNoshow] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const requestedTab = searchParams.get('tab') || 'overview';
  const tab = adminTabs.some(([value]) => value === requestedTab) ? requestedTab : 'overview';
  const selectTab = (value) => {
    setSearchParams(value === 'overview' ? {} : { tab: value });
  };

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try {
      if (tab === 'overview') {
        const { data } = await api.get('/api/admin/stats');
        setStats(data);
      } else if (tab === 'trust') {
        const { data } = await api.get('/api/admin/users?limit=50');
        setUsers(data.users || []);
      } else if (tab === 'listings') {
        const { data } = await api.get('/api/admin/listings?limit=50');
        setListings(data.listings || []);
      } else if (tab === 'disputes') {
        const { data } = await api.get('/api/dispute/admin/all');
        setDisputes(data || []);
      } else {
        const { data } = await api.get('/api/admin/noshow-flags');
        setNoshow(data || []);
      }
    } catch (error) {
      const message = error.response?.data?.error?.message || 'Could not load admin data';
      setLoadError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [tab]);

  const resolve = async (id, payload) => {
    await api.put(`/api/dispute/${id}/resolve`, payload);
    toast.success('Dispute resolved');
    load();
  };

  const trustVerify = async (user) => {
    await api.put(`/api/admin/users/${user.id}/trust-score`, { verified: !user.verified });
    load();
  };

  const delist = async (id) => {
    await api.put(`/api/admin/listings/${id}/force-delist`);
    toast.success('Listing delisted');
    load();
  };

  const resolveNoshow = async (id, action) => {
    await api.put(`/api/admin/noshow-flags/${id}/resolve`, { action });
    toast.success('No-show reviewed');
    load();
  };

  const releaseWindows = async () => {
    const { data } = await api.post('/api/admin/release-windows');
    toast.success(`${data.released} return window(s) released`);
    load();
  };

  const tabCounts = {
    overview: stats?.transactions,
    disputes: stats?.open_disputes ?? disputes.length,
    trust: users.length,
    listings: stats?.listings ?? listings.length,
    noshow: noshow.length
  };

  return (
    <main className="admin-page page-shell admin-shell">
      <section className="admin-hero-panel">
        <div>
          <span>Operations</span>
          <h1>Admin command center</h1>
          <p>Review disputes, seller trust, listing moderation, no-show flags, and expired return windows from one controlled surface.</p>
        </div>
        <button className="secondary-button small" onClick={releaseWindows}><CheckCircle2 size={16} /> Release windows</button>
      </section>
      <div className="tabs admin-tabs">{adminTabs.map(([value, label]) => (
        <button key={value} className={tab === value ? 'selected' : ''} onClick={() => selectTab(value)}>
          {label}
          {tabCounts[value] !== undefined && <span>{tabCounts[value]}</span>}
        </button>
      ))}</div>

      {loading && <PageState compact loading title="Loading admin data" copy="Fetching the current review queue for this tab." />}
      {!loading && loadError && (
        <PageState
          compact
          title="Admin data unavailable"
          copy={loadError}
          action={<button type="button" className="secondary-button small" onClick={load}>Retry</button>}
        />
      )}

      {!loading && !loadError && tab === 'overview' && stats && (
        <>
          <section className="admin-review-strip">
            <article className={stats.open_disputes > 0 ? 'urgent' : ''}>
              <ShieldAlert size={20} />
              <span>Dispute queue</span>
              <strong>{stats.open_disputes}</strong>
              <button type="button" onClick={() => selectTab('disputes')}>Review disputes</button>
            </article>
            <article>
              <Clock3 size={20} />
              <span>Active rentals</span>
              <strong>{stats.active_rentals}</strong>
              <button type="button" onClick={() => selectTab('noshow')}>Check handoffs</button>
            </article>
            <article>
              <UsersRound size={20} />
              <span>Seller trust</span>
              <strong>{stats.users}</strong>
              <button type="button" onClick={() => selectTab('trust')}>Open trust review</button>
            </article>
            <article>
              <PackageSearch size={20} />
              <span>Listing moderation</span>
              <strong>{stats.listings}</strong>
              <button type="button" onClick={() => selectTab('listings')}>Open listings</button>
            </article>
          </section>
          <section className="stats-grid">
            <div><span>Users</span><strong>{stats.users}</strong></div>
            <div><span>Listings</span><strong>{stats.listings}</strong></div>
            <div><span>Transactions</span><strong>{stats.transactions}</strong></div>
            <div><span>Revenue</span><strong>{formatMoney(stats.total_revenue)}</strong></div>
            <div><span>Open disputes</span><strong>{stats.open_disputes}</strong></div>
            <div><span>CO2 saved</span><strong>{Number(stats.sustainability?.co2_saved_kg || 0).toFixed(1)} kg</strong></div>
          </section>
          <section className="admin-recent-panel">
            <div className="section-heading inline">
              <div>
                <h2>Recent transactions</h2>
                <p>Latest marketplace activity for quick escalation checks.</p>
              </div>
            </div>
            <div className="admin-list compact">
              {(stats.recent_transactions || []).map((txn) => (
                <article key={txn.id} className="admin-row">
                  <span>{txn.type}<small>{txn.status} - {new Date(txn.created_at).toLocaleString()}</small></span>
                  <strong>{formatMoney(txn.amount)}</strong>
                  <a className="secondary-button small" href={`/order/${txn.id}`}>Open order</a>
                </article>
              ))}
              {stats.recent_transactions?.length === 0 && (
                <div className="empty-state action-empty compact-empty">
                  <strong>No recent transactions</strong>
                  <span>New buy, swap, and rental transactions will appear here.</span>
                </div>
              )}
            </div>
          </section>
        </>
      )}

      {!loading && !loadError && tab === 'disputes' && (
        <div className="admin-list">
          {disputes.map((dispute) => <DisputeReviewCard key={dispute.id} dispute={dispute} onResolve={resolve} />)}
          {disputes.length === 0 && (
            <div className="empty-state action-empty">
              <strong>No disputes waiting</strong>
              <span>Filed cases with evidence comparison will appear here for admin review.</span>
            </div>
          )}
        </div>
      )}

      {!loading && !loadError && tab === 'trust' && (
        <section className="trust-review-section">
          <div className="section-heading">
            <div>
              <h2>Seller trust review</h2>
              <p>Login identity is handled by Supabase Auth. This badge is only for marketplace trust after manual seller review.</p>
            </div>
          </div>
          <div className="admin-list">{users.map((user) => (
            <article key={user.id} className="admin-row">
              <span>{user.name}<small>{user.email} - {user.verified ? 'Seller verified' : 'Seller not verified'}</small></span>
              <strong>{Number(user.trust_score).toFixed(1)}</strong>
              <button className="secondary-button small" onClick={() => trustVerify(user)}>{user.verified ? 'Remove verification' : 'Verify seller'}</button>
            </article>
          ))}
          {users.length === 0 && (
            <div className="empty-state action-empty">
              <strong>No users loaded</strong>
              <span>User trust and seller verification records will appear here once accounts exist.</span>
            </div>
          )}
          </div>
        </section>
      )}

      {!loading && !loadError && tab === 'listings' && (
        <div className="admin-list">{listings.map((listing) => (
          <article key={listing.id} className="admin-row">
            <span>{listing.title}<small>{listing.status} - {listing.seller?.name}</small></span>
            <strong>{formatMoney(listing.price)}</strong>
            <button className="danger-button small" onClick={() => delist(listing.id)}>Delist</button>
          </article>
        ))}
        {listings.length === 0 && (
          <div className="empty-state action-empty">
            <strong>No listings loaded</strong>
            <span>Published marketplace items will appear here for moderation.</span>
          </div>
        )}
        </div>
      )}

      {!loading && !loadError && tab === 'noshow' && (
        <div className="admin-list">{noshow.map((item) => (
          <article key={item.id} className="admin-row tall">
            <span>
              {item.status.replaceAll('_', ' ')}
              <small>{item.transaction?.listing?.title || 'Transaction item'} - {formatMoney(item.transaction?.amount || 0)}</small>
              <small>Filed by: {item.noshow_filed_by || 'Not recorded'}</small>
            </span>
            <div className="admin-actions">
              <a className="secondary-button small" href={`/order/${item.transaction?.id}`}>View order</a>
              <button className="secondary-button small" onClick={() => resolveNoshow(item.id, 'complete_handoff')}>Complete handoff</button>
              <button className="secondary-button small" onClick={() => resolveNoshow(item.id, 'mark_disputed')}>Mark disputed</button>
              <button className="danger-button small" onClick={() => resolveNoshow(item.id, 'refund_buyer')}>Refund buyer</button>
            </div>
          </article>
        ))}
        {noshow.length === 0 && (
          <div className="empty-state action-empty">
            <strong>No no-show flags</strong>
            <span>Meetup grace timer issues will appear here for admin review and resolution.</span>
          </div>
        )}
        </div>
      )}
    </main>
  );
};

export default AdminPanel;
