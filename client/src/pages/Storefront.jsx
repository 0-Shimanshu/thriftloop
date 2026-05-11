import { UserCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useParams } from 'react-router-dom';
import ListingCard from '../components/ListingCard';
import PageState from '../components/PageState';
import TrustScore from '../components/TrustScore';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';
import { avatarFor } from '../utils/constants';
import { applyImageFallback } from '../utils/imageFallback';

const Storefront = () => {
  const { id } = useParams();
  const { profile } = useAuth();
  const [store, setStore] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [eligibility, setEligibility] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const loadStorefront = () => {
    setStore(null);
    setLoadError('');
    return api.get(`/api/storefront/${id}`)
      .then(({ data }) => setStore(data))
      .catch(() => setLoadError('This storefront could not be loaded.'));
  };

  useEffect(() => {
    loadStorefront();
  }, [id]);

  useEffect(() => {
    if (!profile?.id || profile.id === id) {
      setEligibility(null);
      return;
    }
    api.get(`/api/vouches/eligibility/${id}`)
      .then(({ data }) => setEligibility(data))
      .catch(() => setEligibility(null));
  }, [id, profile?.id]);

  const submitVouch = async (event) => {
    event.preventDefault();
    if (!eligibility?.eligible) return toast.error(eligibility?.reason || 'You cannot vouch for this seller');
    setBusy(true);
    try {
      await api.post('/api/vouches', { vouchee_id: id, note });
      await loadStorefront();
      setNote('');
      setEligibility({ ...eligibility, eligible: false, reason: 'You already vouched for this seller' });
      toast.success('Vouch added');
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not add vouch');
    } finally {
      setBusy(false);
    }
  };

  if (!store) {
    return (
      <main className="page-shell state-shell">
        <PageState
          loading={!loadError}
          title={loadError ? 'Storefront unavailable' : 'Loading storefront'}
          copy={loadError || 'Preparing seller profile, active rack, sales count, and vouches.'}
          action={loadError && (
            <div className="state-action-row">
              <button className="secondary-button small" type="button" onClick={loadStorefront}>Try again</button>
              <Link className="primary-button small" to="/">Browse marketplace</Link>
            </div>
          )}
        />
      </main>
    );
  }
  const user = store.user;

  return (
    <main className="page-shell storefront-page">
      <section className="storefront-hero">
        <img src={user.avatar_url || avatarFor(user.name)} alt={user.name} onError={(event) => applyImageFallback(event, user.name)} />
        <div>
          <h1>{user.name}</h1>
          <p>{user.bio || 'Curated pre-loved fashion from this seller.'}</p>
          <TrustScore score={user.trust_score} />
          {user.verified && <span className="badge good">Seller verified</span>}
        </div>
        <div className="intro-stats"><span><strong>{store.total_sales}</strong> sales</span><span><strong>{store.listings.length}</strong> active</span></div>
      </section>

      <section className="storefront-section panel-surface">
        <div className="section-heading inline">
          <div>
            <h2>Community vouches</h2>
            <p>Trust signals from members with completed marketplace history.</p>
          </div>
          <span className="badge"><UserCheck size={14} /> {store.vouches.length}</span>
        </div>

        <div className="vouch-grid">
          {store.vouches.map((vouch) => (
            <div className="vouch-card" key={vouch.id}>
              <img src={vouch.voucher?.avatar_url || avatarFor(vouch.voucher?.name)} alt={vouch.voucher?.name || 'Voucher'} onError={(event) => applyImageFallback(event, vouch.voucher?.name || 'Voucher')} />
              <div>
                <strong>{vouch.voucher?.name || 'Community member'}</strong>
                <p>{vouch.note || 'Trusted this seller.'}</p>
              </div>
            </div>
          ))}
          {store.vouches.length === 0 && (
            <div className="empty-state action-empty compact-empty">
              <strong>No vouches yet</strong>
              <span>Community vouches appear after eligible members endorse this seller.</span>
            </div>
          )}
        </div>

        {profile?.id && profile.id !== user.id && (
          <form className="vouch-form" onSubmit={submitVouch}>
            <input value={note} onChange={(event) => setNote(event.target.value)} maxLength="180" placeholder="Optional short note" />
            <button className="primary-button small" type="submit" disabled={busy || !eligibility?.eligible}>
              {busy ? 'Adding...' : 'Vouch'}
            </button>
            {eligibility && !eligibility.eligible && <small>{eligibility.reason}</small>}
          </form>
        )}
      </section>

      <div className="browse-listing-grid storefront-grid">
        {store.listings.map((listing) => <ListingCard key={listing.id} listing={listing} />)}
        {store.listings.length === 0 && (
          <div className="empty-state action-empty">
            <strong>No active listings</strong>
            <span>This storefront will show active buy, rent, and swap pieces when the seller publishes them.</span>
          </div>
        )}
      </div>
    </main>
  );
};

export default Storefront;
