import { BarChart3, Eye, EyeOff, Heart, PackageCheck, Pencil, Plus, ReceiptText, RotateCcw, ShoppingBag, Trash2, TrendingUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import PageState from '../components/PageState';
import StatusBadge from '../components/StatusBadge';
import api from '../lib/api';
import { formatMoney } from '../utils/constants';
import { applyImageFallback } from '../utils/imageFallback';

const metricItems = (summary) => [
  ['Active listings', summary.active_listings, 'Visible in browse', ShoppingBag],
  ['Sold', summary.sold_listings, 'Completed sales', PackageCheck],
  ['Revenue', formatMoney(summary.total_revenue), 'Released orders', ReceiptText],
  ['Conversion', `${summary.conversion_rate}%`, 'Sold vs total', TrendingUp],
  ['Views', summary.total_views, 'Across listings', Eye],
  ['Saves', summary.total_saves, 'Wishlist intent', Heart],
  ['Avg days to sell', summary.avg_days_to_sell, 'Completed orders', BarChart3],
  ['Open disputes', summary.open_disputes, 'Needs attention', ReceiptText]
];

const SellerDashboard = () => {
  const [analytics, setAnalytics] = useState(null);
  const [listings, setListings] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [removingId, setRemovingId] = useState('');
  const [relistingId, setRelistingId] = useState('');

  const refresh = () => {
    setLoadError('');
    Promise.all([
      api.get('/api/analytics/seller'),
      api.get('/api/listings/me/all'),
      api.get('/api/transactions/me?role=seller')
    ]).then(([analyticsRes, listingsRes, transactionsRes]) => {
      setAnalytics(analyticsRes.data);
      setListings(listingsRes.data || []);
      setTransactions(transactionsRes.data || []);
    }).catch(() => {
      setAnalytics(null);
      setListings([]);
      setTransactions([]);
      setLoadError('Could not load seller analytics right now.');
    });
  };

  useEffect(refresh, []);

  const delistListing = async (listing) => {
    if (typeof window !== 'undefined' && !window.confirm(`Delist "${listing.title}" from Browse? You can edit and relist it later.`)) return;
    setRemovingId(listing.id);
    try {
      const { data } = await api.put(`/api/listings/${listing.id}/delist`);
      setListings((current) => current.map((item) => item.id === listing.id ? { ...item, ...data } : item));
      toast.success('Listing delisted');
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not delist listing');
    } finally {
      setRemovingId('');
    }
  };

  const relistListing = async (listing) => {
    setRelistingId(listing.id);
    try {
      const { data } = await api.put(`/api/listings/${listing.id}/relist`);
      setListings((current) => current.map((item) => item.id === listing.id ? { ...item, ...data } : item));
      toast.success('Listing is active again');
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not relist listing');
    } finally {
      setRelistingId('');
    }
  };

  const removeListing = async (listing) => {
    if (typeof window !== 'undefined' && !window.confirm(`Permanently remove "${listing.title}"? This cannot be undone.`)) return;
    setRemovingId(listing.id);
    try {
      await api.delete(`/api/listings/${listing.id}`);
      setListings((current) => current.filter((item) => item.id !== listing.id));
      toast.success('Listing permanently removed');
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not remove listing');
    } finally {
      setRemovingId('');
    }
  };

  if (!analytics) {
    return (
      <main className="page-shell state-shell">
        <PageState
          loading={!loadError}
          title={loadError ? 'Seller workspace unavailable' : 'Loading seller workspace'}
          copy={loadError || 'Gathering listing performance, revenue, views, saves, and dispute health.'}
          action={loadError && <button className="secondary-button small" type="button" onClick={refresh}>Try again</button>}
        />
      </main>
    );
  }
  const summary = analytics.summary;
  const transactionByListing = new Map(
    transactions
      .filter((txn) => txn.listing_id && !['cancelled', 'refunded'].includes(txn.status))
      .map((txn) => [txn.listing_id, txn])
  );

  return (
    <main className="seller-dashboard-page seller-workspace-v2">
      <section className="seller-v2-hero">
        <div className="seller-v2-hero-inner">
          <div>
            <h1>Seller workspace</h1>
            <p>Manage listings, watch buyer intent, and keep every sale, rental, and swap ready for handoff.</p>
          </div>
          <div className="seller-v2-hero-actions">
            <Link className="primary-button large" to="/create-listing"><Plus size={17} /> New listing</Link>
            <Link className="secondary-button large" to="/orders"><PackageCheck size={17} /> Orders</Link>
          </div>
        </div>
      </section>

      <section className="seller-v2-shell">
        <section className="seller-v2-actions" aria-label="Seller shortcuts">
          <Link to="/create-listing"><Plus size={18} /><span>List item</span><strong>Add proof photos and publish</strong></Link>
          <Link to="/offers"><ReceiptText size={18} /><span>Offers</span><strong>Accept, counter, or decline</strong></Link>
          <Link to="/orders"><PackageCheck size={18} /><span>Orders</span><strong>Track handoffs and releases</strong></Link>
        </section>

        <section className="seller-v2-kpis">
          <div className="seller-kpi-primary">
            <span>Released revenue</span>
            <strong>{formatMoney(summary.total_revenue)}</strong>
            <small>{summary.sold_listings || 0} completed sale(s)</small>
          </div>
          <div className="seller-kpi-grid">
            {metricItems(summary).filter(([label]) => label !== 'Revenue').map(([label, value, note, Icon]) => (
              <div className="seller-kpi-line" key={label}>
                <Icon size={17} />
                <span>{label}</span>
                <strong>{value}</strong>
                <small>{note}</small>
              </div>
            ))}
          </div>
        </section>

        <section className="seller-v2-insights">
          {analytics.top_listing && (
            <article className="seller-v2-best">
              <img src={analytics.top_listing.images?.[0]} alt={analytics.top_listing.title} onError={(event) => applyImageFallback(event, analytics.top_listing.title)} />
              <div>
                <span>Best performer</span>
                <h2>{analytics.top_listing.title}</h2>
                <p>{analytics.top_listing.views} views and {analytics.top_listing.saves} saves</p>
                <Link className="secondary-button small" to={`/listing/${analytics.top_listing.id}`}>Open listing</Link>
              </div>
            </article>
          )}

          <article className="seller-v2-category">
            <div className="compact-heading">
              <h2>Category breakdown</h2>
              <p>Where your current rack is concentrated.</p>
            </div>
            {analytics.category_breakdown_items?.length > 0 ? analytics.category_breakdown_items.map((item) => (
              <div key={item.category} className="category-bar">
                <span>{item.category}</span>
                <div><i style={{ width: `${Math.max(8, (item.count / Math.max(1, listings.length)) * 100)}%` }} /></div>
                <strong>{item.count}</strong>
              </div>
            )) : <p className="muted">Category mix appears after listings are added.</p>}
          </article>
        </section>

        <section className="seller-v2-listings">
          <div className="seller-v2-section-head">
            <div>
              <h2>Your listings</h2>
              <p>Keep active items photo-rich, correctly priced, and ready for buy, rent, or swap.</p>
            </div>
            <Link className="secondary-button small" to="/create-listing"><Plus size={14} /> Add item</Link>
          </div>
          <div className="seller-v2-table">
            <div className="seller-v2-row seller-v2-row-head">
              <span>Item</span>
              <span>Status</span>
              <span>Price</span>
              <span>Signals</span>
              <span>Actions</span>
            </div>
            {listings.map((listing) => {
              const linkedTransaction = transactionByListing.get(listing.id);
              return (
                <article key={listing.id} className="seller-v2-row">
                  <div className="seller-v2-item">
                    <img src={listing.images?.[0]} alt={listing.title} onError={(event) => applyImageFallback(event, listing.title)} />
                    <div>
                      <Link to={`/listing/${listing.id}`}><strong>{listing.title}</strong></Link>
                      <small>{listing.size} / {listing.locality} / {(listing.available_for || []).join(', ')}</small>
                      {listing.status === 'reserved' && (
                        <small className="seller-reserved-note">
                          {linkedTransaction ? `Reserved by buyer - ${linkedTransaction.status.replaceAll('_', ' ')}` : 'Reserved for checkout'}
                        </small>
                      )}
                    </div>
                  </div>
                  <StatusBadge status={listing.status} />
                  <strong>{formatMoney(listing.price)}</strong>
                  <small>{listing.views || 0} views / {listing.saves || 0} saves</small>
                  <div className="seller-v2-actions-cell">
                    {linkedTransaction && (
                      <Link className="primary-button small" to={`/order/${linkedTransaction.id}`}>
                        <PackageCheck size={14} /> Open order
                      </Link>
                    )}
                    {!['sold', 'reserved', 'rented'].includes(listing.status) && (
                      <Link className="secondary-button small" to={`/listing/${listing.id}/edit`}><Pencil size={14} /> Edit</Link>
                    )}
                    {listing.status === 'active' && (
                      <button className="secondary-button small" type="button" disabled={removingId === listing.id} onClick={() => delistListing(listing)}>
                        <EyeOff size={14} /> Delist
                      </button>
                    )}
                    {listing.status === 'delisted' && (
                      <button className="secondary-button small" type="button" disabled={relistingId === listing.id} onClick={() => relistListing(listing)}>
                        <RotateCcw size={14} /> Relist
                      </button>
                    )}
                    {!['sold', 'reserved', 'rented'].includes(listing.status) && (
                      <button className="secondary-button danger small" type="button" disabled={removingId === listing.id} onClick={() => removeListing(listing)}>
                        <Trash2 size={14} /> Remove
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
            {listings.length === 0 && (
              <div className="empty-state action-empty">
                <strong>Your rack is empty</strong>
                <span>Create a listing with front, back, and proof photos so buyers can trust the condition before checkout.</span>
                <Link className="primary-button small" to="/create-listing"><Plus size={15} /> Create listing</Link>
              </div>
            )}
          </div>
        </section>
      </section>
    </main>
  );
};

export default SellerDashboard;
