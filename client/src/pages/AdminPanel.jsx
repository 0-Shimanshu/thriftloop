import { CheckCircle2, Clock3, Mail, MapPin, PackageSearch, Search, ShieldAlert, ShieldCheck, Store, UsersRound } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useSearchParams } from 'react-router-dom';
import PageState from '../components/PageState';
import api from '../lib/api';
import { avatarFor, formatMoney } from '../utils/constants';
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
  const [userQuery, setUserQuery] = useState('');
  const [listingQuery, setListingQuery] = useState('');
  const [listingStatus, setListingStatus] = useState('all');
  const [transactionQuery, setTransactionQuery] = useState('');
  const [transactionType, setTransactionType] = useState('all');
  const [transactionStatus, setTransactionStatus] = useState('all');
  const [noShowQuery, setNoShowQuery] = useState('');
  const [noShowStatus, setNoShowStatus] = useState('all');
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
  const filteredUsers = useMemo(() => {
    const query = userQuery.trim().toLowerCase();
    if (!query) return users;
    return users.filter((user) => [user.name, user.email, user.locality]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(query)));
  }, [users, userQuery]);
  const userSummary = useMemo(() => {
    const verified = users.filter((user) => user.verified).length;
    const average = users.length
      ? users.reduce((sum, user) => sum + Number(user.trust_score || 0), 0) / users.length
      : 0;
    return { verified, unverified: Math.max(0, users.length - verified), average };
  }, [users]);
  const filteredListings = useMemo(() => {
    const query = listingQuery.trim().toLowerCase();
    return listings.filter((listing) => {
      const statusMatch = listingStatus === 'all' || listing.status === listingStatus;
      const searchMatch = !query || [listing.title, listing.category, listing.locality, listing.seller?.name, listing.seller?.email]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));
      return statusMatch && searchMatch;
    });
  }, [listings, listingQuery, listingStatus]);
  const recentTransactions = stats?.recent_transactions || [];
  const transactionTypes = useMemo(() => (
    [...new Set(recentTransactions.map((txn) => txn.type).filter(Boolean))]
  ), [recentTransactions]);
  const transactionStatuses = useMemo(() => (
    [...new Set(recentTransactions.map((txn) => txn.status).filter(Boolean))]
  ), [recentTransactions]);
  const filteredTransactions = useMemo(() => {
    const query = transactionQuery.trim().toLowerCase();
    return recentTransactions.filter((txn) => {
      const typeMatch = transactionType === 'all' || txn.type === transactionType;
      const statusMatch = transactionStatus === 'all' || txn.status === transactionStatus;
      const created = txn.created_at ? new Date(txn.created_at).toLocaleString() : '';
      const searchable = [
        txn.type,
        txn.status?.replaceAll('_', ' '),
        txn.amount,
        txn.id,
        created
      ].filter(Boolean).join(' ').toLowerCase();
      return typeMatch && statusMatch && (!query || searchable.includes(query));
    });
  }, [recentTransactions, transactionQuery, transactionType, transactionStatus]);
  const noShowStatuses = useMemo(() => (
    [...new Set(noshow.map((item) => item.status).filter(Boolean))]
  ), [noshow]);
  const filteredNoShow = useMemo(() => {
    const query = noShowQuery.trim().toLowerCase();
    return noshow.filter((item) => {
      const txn = item.transaction || {};
      const listing = txn.listing || {};
      const statusMatch = noShowStatus === 'all' || item.status === noShowStatus;
      const searchable = [
        item.status?.replaceAll('_', ' '),
        listing.title,
        listing.category,
        txn.type,
        txn.status?.replaceAll('_', ' '),
        txn.amount,
        item.noshow_filed_by,
        item.id
      ].filter(Boolean).join(' ').toLowerCase();
      return statusMatch && (!query || searchable.includes(query));
    });
  }, [noshow, noShowQuery, noShowStatus]);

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
              <span className="admin-filter-count">{filteredTransactions.length} shown</span>
            </div>
            <div className="admin-transaction-toolbar">
              <label className="admin-search-field admin-transaction-search">
                <Search size={16} />
                <input
                  value={transactionQuery}
                  onChange={(event) => setTransactionQuery(event.target.value)}
                  placeholder="Search status, type, amount, date..."
                />
              </label>
              <select value={transactionType} onChange={(event) => setTransactionType(event.target.value)}>
                <option value="all">All types</option>
                {transactionTypes.map((type) => (
                  <option key={type} value={type}>{type.replaceAll('_', ' ')}</option>
                ))}
              </select>
              <select value={transactionStatus} onChange={(event) => setTransactionStatus(event.target.value)}>
                <option value="all">All statuses</option>
                {transactionStatuses.map((status) => (
                  <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>
                ))}
              </select>
              {(transactionQuery || transactionType !== 'all' || transactionStatus !== 'all') && (
                <button
                  type="button"
                  className="secondary-button small"
                  onClick={() => {
                    setTransactionQuery('');
                    setTransactionType('all');
                    setTransactionStatus('all');
                  }}
                >
                  Reset
                </button>
              )}
            </div>
            <div className="admin-list compact admin-transaction-scroll">
              {filteredTransactions.map((txn) => (
                <article key={txn.id} className="admin-row admin-transaction-row">
                  <div className="admin-transaction-main">
                    <span>{txn.type || 'transaction'}</span>
                    <strong>{txn.status?.replaceAll('_', ' ') || 'unknown status'}</strong>
                    <small>{txn.created_at ? new Date(txn.created_at).toLocaleString() : 'No timestamp'}</small>
                  </div>
                  <strong className="admin-transaction-amount">{formatMoney(txn.amount)}</strong>
                  <a className="secondary-button small" href={`/order/${txn.id}`}>Review transaction</a>
                </article>
              ))}
              {recentTransactions.length === 0 && (
                <div className="empty-state action-empty compact-empty">
                  <strong>No recent transactions</strong>
                  <span>New buy, swap, and rental transactions will appear here.</span>
                </div>
              )}
              {recentTransactions.length > 0 && filteredTransactions.length === 0 && (
                <div className="empty-state action-empty compact-empty">
                  <strong>No transactions match</strong>
                  <span>Clear one filter or search for a different status, type, amount, or date.</span>
                </div>
              )}
            </div>
          </section>
        </>
      )}

      {!loading && !loadError && tab === 'disputes' && (
        <div className="admin-list admin-dispute-scroll">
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
          <div className="section-heading admin-section-head">
            <div>
              <h2>Seller trust review</h2>
              <p>Supabase Auth handles login identity. This directory is only for marketplace trust, public seller badges, and manual review.</p>
            </div>
          </div>
          <div className="admin-directory-toolbar">
            <label className="admin-search-field">
              <Search size={17} />
              <input value={userQuery} onChange={(event) => setUserQuery(event.target.value)} placeholder="Search name, email, locality..." />
            </label>
            <div className="admin-directory-stats">
              <span><strong>{users.length}</strong> users</span>
              <span><strong>{userSummary.verified}</strong> seller verified</span>
              <span><strong>{userSummary.average.toFixed(1)}</strong> avg trust</span>
            </div>
          </div>
          <div className="admin-person-list">{filteredUsers.map((user) => (
            <article key={user.id} className="admin-person-row">
              <Link to={`/storefront/${user.id}`} className="admin-person-main">
                <img src={user.avatar_url || avatarFor(user.name)} alt={user.name || 'User'} onError={(event) => applyImageFallback(event, user.name || 'User')} />
                <span>
                  <strong>{user.name || 'Unnamed user'}</strong>
                  <small><Mail size={13} /> {user.email}</small>
                  <small><MapPin size={13} /> {user.locality || 'Locality not set'}</small>
                </span>
              </Link>
              <div className="admin-person-trust">
                <span>Trust score</span>
                <strong>{Number(user.trust_score || 0).toFixed(1)}</strong>
              </div>
              <div className={user.verified ? 'admin-person-badge verified' : 'admin-person-badge'}>
                <ShieldCheck size={16} />
                <span>{user.verified ? 'Seller verified' : 'Needs review'}</span>
              </div>
              <div className="admin-person-actions">
                <button className="secondary-button small" onClick={() => trustVerify(user)}>{user.verified ? 'Remove badge' : 'Verify seller'}</button>
                <Link className="secondary-button small" to={`/storefront/${user.id}`}><Store size={14} /> Storefront</Link>
              </div>
            </article>
          ))}
            {filteredUsers.length === 0 && (
              <div className="empty-state action-empty">
                <strong>No users found</strong>
                <span>Try a different name, email, or locality.</span>
              </div>
            )}
          </div>
        </section>
      )}

      {!loading && !loadError && tab === 'listings' && (
        <section className="admin-listing-moderation">
          <div className="section-heading admin-section-head">
            <div>
              <h2>Listing moderation</h2>
              <p>Review published, reserved, sold, and delisted pieces with seller context before taking action.</p>
            </div>
          </div>
          <div className="admin-directory-toolbar">
            <label className="admin-search-field">
              <Search size={17} />
              <input value={listingQuery} onChange={(event) => setListingQuery(event.target.value)} placeholder="Search title, seller, city..." />
            </label>
            <select className="admin-filter-select" value={listingStatus} onChange={(event) => setListingStatus(event.target.value)}>
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="reserved">Reserved</option>
              <option value="sold">Sold</option>
              <option value="rented">Rented</option>
              <option value="delisted">Delisted</option>
            </select>
            <div className="admin-directory-stats">
              <span><strong>{filteredListings.length}</strong> shown</span>
              <span><strong>{listings.length}</strong> total</span>
            </div>
          </div>
          <div className="admin-moderation-list">{filteredListings.map((listing) => (
            <article key={listing.id} className="admin-listing-row">
              <Link to={`/listing/${listing.id}`} className="admin-listing-main">
                <img src={listing.images?.[0] || undefined} alt={listing.title} onError={(event) => applyImageFallback(event, listing.title)} />
                <span>
                  <strong>{listing.title}</strong>
                  <small>{listing.category || 'Uncategorized'} - {listing.locality || 'No locality'}</small>
                  <small>Seller: {listing.seller?.name || listing.seller?.email || 'Unknown'}</small>
                </span>
              </Link>
              <span className={`status-badge ${listing.status}`}>{listing.status}</span>
              <strong>{formatMoney(listing.price)}</strong>
              <div className="admin-person-actions">
                <Link className="secondary-button small" to={`/listing/${listing.id}`}>Open</Link>
                <button className="danger-button small" disabled={listing.status === 'delisted'} onClick={() => delist(listing.id)}>Delist</button>
              </div>
            </article>
          ))}
            {filteredListings.length === 0 && (
              <div className="empty-state action-empty">
                <strong>No listings found</strong>
                <span>Try a different search or status filter.</span>
              </div>
            )}
          </div>
        </section>
      )}

      {!loading && !loadError && tab === 'noshow' && (
        <section className="admin-noshow-section">
          <div className="section-heading admin-section-head">
            <div>
              <h2>No-show review</h2>
              <p>Resolve missed meetup handoffs, disputed grace windows, and cases where escrow needs an admin decision.</p>
            </div>
          </div>
          <div className="admin-directory-toolbar">
            <label className="admin-search-field">
              <Search size={17} />
              <input value={noShowQuery} onChange={(event) => setNoShowQuery(event.target.value)} placeholder="Search item, status, amount, filed by..." />
            </label>
            <select className="admin-filter-select" value={noShowStatus} onChange={(event) => setNoShowStatus(event.target.value)}>
              <option value="all">All no-shows</option>
              {noShowStatuses.map((status) => (
                <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>
              ))}
            </select>
            <div className="admin-directory-stats">
              <span><strong>{filteredNoShow.length}</strong> shown</span>
              <span><strong>{noshow.length}</strong> total</span>
            </div>
          </div>
          <div className="admin-noshow-scroll">
            {filteredNoShow.map((item) => {
              const txn = item.transaction || {};
              const listing = txn.listing || {};
              const image = listing.images?.[0];
              return (
                <article key={item.id} className="admin-noshow-row">
                  <div className="admin-noshow-main">
                    <img src={image || undefined} alt={listing.title || 'No-show listing'} onError={(event) => applyImageFallback(event, listing.title || 'No-show listing')} />
                    <span>
                      <strong>{listing.title || 'Transaction item'}</strong>
                      <small>{txn.type || 'handoff'} - {formatMoney(txn.amount || 0)}</small>
                      <small>Transaction: {txn.status?.replaceAll('_', ' ') || 'No status recorded'}</small>
                    </span>
                  </div>
                  <div className="admin-noshow-status">
                    <span className={`status-badge ${item.status || ''}`}>{item.status?.replaceAll('_', ' ') || 'no-show'}</span>
                    <small>Filed by</small>
                    <strong>{item.noshow_filed_by ? item.noshow_filed_by.slice(0, 8) : 'Not recorded'}</strong>
                  </div>
                  <div className="admin-actions">
                    {txn.id && <Link className="secondary-button small" to={`/order/${txn.id}`}>Review transaction</Link>}
                    <button className="secondary-button small" onClick={() => resolveNoshow(item.id, 'complete_handoff')}>Complete handoff</button>
                    <button className="secondary-button small" onClick={() => resolveNoshow(item.id, 'mark_disputed')}>Mark disputed</button>
                    <button className="danger-button small" onClick={() => resolveNoshow(item.id, 'refund_buyer')}>Refund buyer</button>
                  </div>
                </article>
              );
            })}
          {noshow.length === 0 && (
            <div className="empty-state action-empty">
              <strong>No no-show flags</strong>
              <span>Meetup grace timer issues will appear here for admin review and resolution.</span>
            </div>
          )}
            {noshow.length > 0 && filteredNoShow.length === 0 && (
              <div className="empty-state action-empty">
                <strong>No no-shows match</strong>
                <span>Clear the filter or search a different item, amount, status, or user id.</span>
              </div>
            )}
          </div>
        </section>
      )}
    </main>
  );
};

export default AdminPanel;
