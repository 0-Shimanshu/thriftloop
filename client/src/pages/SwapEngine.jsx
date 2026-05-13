import { IndianRupee, Repeat2, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import ListingCard from '../components/ListingCard';
import PageState from '../components/PageState';
import SwapCard from '../components/SwapCard';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';
import { formatMoney } from '../utils/constants';
import { applyImageFallback } from '../utils/imageFallback';

const SwapEngine = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const targetId = params.get('target');
  const [tab, setTab] = useState(targetId ? 'propose' : 'browse');
  const [opportunities, setOpportunities] = useState([]);
  const [myListings, setMyListings] = useState([]);
  const [swaps, setSwaps] = useState([]);
  const [target, setTarget] = useState(null);
  const [mine, setMine] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try {
      if (tab === 'browse') {
        const { data } = await api.get('/api/swap/opportunities');
        setOpportunities(data || []);
      }
      if (tab === 'my') {
        const { data } = await api.get('/api/swap/me');
        setSwaps(data || []);
      }
      if (tab === 'propose') {
        const [{ data: own }, targetRes, opportunityRes] = await Promise.all([
          api.get('/api/listings/me/all?status=active'),
          targetId ? api.get(`/api/listings/${targetId}`) : Promise.resolve({ data: null }),
          opportunities.length ? Promise.resolve({ data: opportunities }) : api.get('/api/swap/opportunities')
        ]);
        setMyListings((own || []).filter((item) => item.available_for?.includes('swap')));
        setOpportunities(opportunityRes.data || []);
        if (targetRes.data) setTarget(targetRes.data);
      }
    } catch {
      setLoadError('Could not load swap data right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [tab, targetId]);

  useEffect(() => {
    if (targetId) setTab('propose');
  }, [targetId]);

  const chooseTarget = (listing) => {
    setTarget(listing);
    setTab('propose');
    navigate('/swap', { replace: true });
    window.setTimeout(() => {
      document.getElementById('swap-builder')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const propose = async () => {
    if (!mine || !target) return toast.error('Choose both items');
    setBusy(true);
    try {
      await api.post('/api/swap', { listing_id_a: mine, listing_id_b: target.id });
      toast.success('Swap proposed');
      setTab('my');
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not send swap proposal');
    } finally {
      setBusy(false);
    }
  };

  const selectedMine = myListings.find((item) => item.id === mine);
  const gap = selectedMine && target ? Math.abs(Number(selectedMine.price) - Number(target.price)) : 0;
  const gapPayer = selectedMine && target
    ? Number(selectedMine.price) < Number(target.price) ? 'You pay the gap' : Number(selectedMine.price) > Number(target.price) ? 'They pay the gap' : 'No value gap'
    : 'Choose both items';

  return (
    <main className="swap-page">
      <section className="subpage-hero swap-hero">
        <div className="page-shell subpage-hero-grid">
          <div>
            <h1>Swap wardrobe value, not guesswork.</h1>
            <p>Pick their item, offer yours, and let ThriftLoop calculate the value gap and deposit path before either side commits.</p>
          </div>
          <div className="hero-proof-stack">
            <span><Repeat2 size={18} /> Two-sided confirmation</span>
            <span><IndianRupee size={18} /> Value gap clearly shown</span>
            <span><ShieldCheck size={18} /> Escrow-backed handoff</span>
          </div>
        </div>
      </section>

      <section className="page-shell">
        <div className="secondary-nav-tabs">
          <button type="button" className={tab === 'browse' ? 'selected' : ''} onClick={() => setTab('browse')}>Browse swaps</button>
          {tab === 'propose' && <button type="button" className="selected">Proposal builder</button>}
          <button type="button" className={tab === 'my' ? 'selected' : ''} onClick={() => setTab('my')}>My swaps</button>
        </div>
      </section>

      {loadError && (
        <section className="page-shell">
          <PageState compact title="Swap desk unavailable" copy={loadError} action={<button className="secondary-button small" type="button" onClick={load}>Try again</button>} />
        </section>
      )}

      {tab === 'browse' && !loadError && (
        <section className="page-shell">
          <div className="section-heading">
            <div>
              <h2>Available for swap</h2>
              <p>Open a listing or start a proposal directly from the rack.</p>
            </div>
          </div>
          {loading ? <PageState compact loading title="Loading swap rack" copy="Finding active listings marked for swap." /> : <div className="browse-listing-grid">
            {opportunities.map((listing) => (
              <article key={listing.id} className="swap-opportunity-card">
                <ListingCard listing={listing} />
                <button className="secondary-button small full" type="button" onClick={() => chooseTarget(listing)}>Propose swap</button>
              </article>
            ))}
            {opportunities.length === 0 && (
              <div className="empty-state action-empty">
                <strong>No swap-ready listings right now</strong>
                <span>Swap opportunities appear when sellers mark active listings as swap-enabled.</span>
                <Link className="secondary-button small" to="/">Browse all listings</Link>
              </div>
            )}
          </div>}
        </section>
      )}

      {tab === 'propose' && !loadError && (
        <section className="page-shell swap-builder-grid" id="swap-builder">
          {loading ? (
            <div className="swap-builder-panel swap-builder-loading">
              <PageState compact loading title="Loading proposal builder" copy="Preparing your swap-enabled wardrobe and target item." />
            </div>
          ) : <>
          <div className="swap-builder-panel">
            <div className="section-heading inline"><h2>Their item</h2></div>
            {target && (
              <div className="selected-swap-target">
                <ListingCard listing={target} />
              </div>
            )}
            <div className="proposal-target-list">
              {(opportunities || []).filter((item) => item.id !== target?.id).slice(0, 8).map((listing) => (
                <button key={listing.id} type="button" onClick={() => chooseTarget(listing)}>
                  <img src={listing.images?.[0]} alt={listing.title} onError={(event) => applyImageFallback(event, listing.title)} />
                  <span>{listing.title}</span>
                  <strong>{formatMoney(listing.price)}</strong>
                </button>
              ))}
            </div>
            {!target && opportunities.length === 0 && (
              <div className="empty-state action-empty compact-empty">
                <strong>No swap-ready listings right now</strong>
                <span>When sellers mark pieces for swap, you can choose their item here directly.</span>
                <Link className="secondary-button small" to="/">Browse marketplace</Link>
              </div>
            )}
          </div>
          <div className="swap-builder-panel wardrobe-picker">
            <div className="section-heading inline"><h2>Your wardrobe</h2></div>
            <div className="wardrobe-list">
              {myListings.map((listing) => (
                <button key={listing.id} type="button" className={mine === listing.id ? 'selected' : ''} onClick={() => setMine(listing.id)}>
                  <img src={listing.images?.[0]} alt={listing.title} onError={(event) => applyImageFallback(event, listing.title)} />
                  <span>{listing.title}</span>
                  <strong>{formatMoney(listing.price)}</strong>
                </button>
              ))}
              {myListings.length === 0 && (
                <div className="empty-state action-empty compact-empty">
                  <strong>No swap pieces listed</strong>
                  <span>Create a listing and enable swap mode before sending a proposal.</span>
                  <Link className="secondary-button small" to="/create-listing">Create listing</Link>
                </div>
              )}
            </div>
          </div>
          <aside className="swap-value-panel">
            <span>Proposal review</span>
            <h2>{gapPayer}</h2>
            <strong>{formatMoney(gap)}</strong>
            <p>Both sides still confirm before payment. Deposits and value gap are held until the handoff is confirmed.</p>
            <button className="primary-button full" disabled={busy || !mine || !target} onClick={propose}>{busy ? 'Sending...' : 'Send proposal'}</button>
            <Link className="secondary-button full" to="/create-listing">List another swap item</Link>
          </aside>
          </>}
        </section>
      )}

      {tab === 'my' && !loadError && (
        <section className="page-shell">
          <div className="section-heading">
            <div>
              <h2>Swap desk</h2>
              <p>Accepted swaps move into escrow and handoff from here.</p>
            </div>
          </div>
          {loading ? <PageState compact loading title="Loading swap desk" copy="Checking proposals, payments, and order links." /> : <div className="stack">{swaps.map((swap) => <SwapCard key={swap.id} swap={swap} currentUserId={user?.id} onUpdate={load} />)}</div>}
          {!loading && swaps.length === 0 && (
            <div className="empty-state action-empty">
              <strong>No swap proposals yet</strong>
              <span>When you send or receive proposals, their accept, payment, and order state will appear here.</span>
              <button className="secondary-button small" type="button" onClick={() => setTab('browse')}>Find swap pieces</button>
            </div>
          )}
        </section>
      )}
    </main>
  );
};

export default SwapEngine;
