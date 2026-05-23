import { Camera, Clock, RotateCcw, ShieldCheck, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import ListingCard from '../components/ListingCard';
import PageState from '../components/PageState';
import SearchFilters from '../components/SearchFilters';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';
import { CATEGORIES } from '../utils/constants';
import { applyImageFallback } from '../utils/imageFallback';
import { hasManualDiscoveryFilter, hasPersonalizationPrefs, personalizeListings } from '../utils/personalizedFeed';

const baseFilters = {
  q: '',
  category: '',
  size: '',
  condition: '',
  min_price: '',
  max_price: '',
  locality: '',
  available_for: '',
  gender_target: '',
  sort: 'created_at',
  page: 1
};

const categoryLabels = {
  tops: 'Tops',
  bottoms: 'Bottoms',
  dress: 'Dresses',
  outerwear: 'Outerwear',
  footwear: 'Footwear',
  accessories: 'Accessories'
};

const modeTabs = [
  ['', 'All'],
  ['buy', 'Buy'],
  ['rental', 'Rent'],
  ['swap', 'Swap']
];

const heroParticles = Array.from({ length: 30 }, (_, index) => index);

const Home = () => {
  const { profile } = useAuth();
  const location = useLocation();
  const [filters, setFilters] = useState(baseFilters);
  const [listings, setListings] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, total_pages: 1 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const stylePrefs = profile?.style_prefs || null;
  const stylePrefsKey = JSON.stringify(stylePrefs || {});
  const page = Number(filters.page || 1);
  const personalizationActive = hasPersonalizationPrefs(stylePrefs) && !hasManualDiscoveryFilter(filters);

  const updateFilters = (patch) => setFilters((current) => ({ ...current, ...patch, page: 1 }));

  const scrollToMarketplace = () => {
    window.setTimeout(() => {
      document.getElementById('marketplace')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const applyMarketplaceMode = (mode = '') => {
    updateFilters({ available_for: mode });
    scrollToMarketplace();
  };

  useEffect(() => {
    const mode = new URLSearchParams(location.search).get('mode');
    if (['buy', 'swap', 'rental'].includes(mode)) {
      setFilters((current) => ({ ...current, available_for: mode, page: 1 }));
      scrollToMarketplace();
    }
  }, [location.search]);

  useEffect(() => {
    const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
    setLoading(true);
    setLoadError('');
    api.get(`/api/listings?${params}`)
      .then(({ data }) => {
        const nextListings = personalizeListings(data.listings || [], stylePrefs, filters);
        setListings((current) => (page > 1 ? [...current, ...nextListings] : nextListings));
        setMeta(data);
      })
      .catch(() => {
        if (page === 1) setListings([]);
        setMeta({ total: 0, page: 1, total_pages: 1 });
        setLoadError('Could not load marketplace listings right now.');
      })
      .finally(() => setLoading(false));
  }, [filters, stylePrefsKey, page, reloadKey]);

  return (
    <main className="home-page">
      <section className="home-hero browse-hero">
        <div className="home-particle-field" aria-hidden="true">
          {heroParticles.map((particle) => <span key={particle} />)}
        </div>
        <div className="page-shell browse-hero-grid">
          <div className="browse-hero-copy">
            <span className="hero-kicker"><Sparkles size={14} /> Second hand . First choice</span>
            <h1>Refresh your wardrobe. Keep fashion in circulation.</h1>
            <p>Buy, swap, rent, and try on pre-loved fashion with escrow, trust scores, and dispute-safe handoffs.</p>
            <div className="hero-actions browse-hero-actions">
              <button type="button" className="primary-button" onClick={scrollToMarketplace}>Browse pieces</button>
              <Link className="secondary-button" to="/create-listing">List an item</Link>
            </div>
          </div>
          <div className="browse-hero-art" aria-hidden="true">
            <div className="hero-drop-card hero-drop-main">
              <img src="https://images.unsplash.com/photo-1496747611176-843222e1e57c?w=900&auto=format&fit=crop" alt="Block heel sandals" onError={(event) => applyImageFallback(event, 'Block heel sandals')} />
              <div>
                <span>Grade A</span>
                <strong>Rs 2,624</strong>
                <p>Block heel sandals</p>
              </div>
            </div>
            <div className="hero-drop-card hero-drop-side">
              <img src="https://images.unsplash.com/photo-1483985988355-763728e1935b?w=700&auto=format&fit=crop" alt="Rent ready edit" onError={(event) => applyImageFallback(event, 'Rent ready edit')} />
              <span>Rent ready</span>
            </div>
            <div className="hero-trust-card">
              <ShieldCheck size={17} />
              <strong>Escrow protected</strong>
              <span>Release after QR handoff</span>
            </div>
            <div className="hero-tryon-chip">
              <Sparkles size={16} />
              <span>Try-on preview</span>
            </div>
          </div>
        </div>
      </section>

      <section className="browse-controls" id="marketplace">
        <div className="page-shell browse-controls-shell">
          <div className="browse-filter-top">
            <div className="mode-tabs" role="tablist" aria-label="Marketplace mode">
              {modeTabs.map(([value, label]) => (
                <button
                  key={label}
                  type="button"
                  role="tab"
                  aria-selected={filters.available_for === value}
                  className={filters.available_for === value ? 'selected' : ''}
                  onClick={() => applyMarketplaceMode(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            <SearchFilters filters={filters} onChange={setFilters} compact />
          </div>
          <div className="category-row">
            <button
              type="button"
              className={!filters.category ? 'selected' : ''}
              onClick={() => updateFilters({ category: '' })}
            >
              All
            </button>
            {CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                className={filters.category === category ? 'selected' : ''}
                onClick={() => updateFilters({ category })}
              >
                {categoryLabels[category] || category}
              </button>
            ))}
            <span className="result-count">{meta.total || 0} results</span>
          </div>
        </div>
      </section>

      <section className="page-shell browse-market">
        <div className="browse-grid-head">
          <div>
            <h2>{filters.available_for ? `${modeTabs.find(([value]) => value === filters.available_for)?.[1]} pieces` : 'Fresh marketplace finds'}</h2>
            <p>{personalizationActive ? 'Reordered from your style quiz preferences.' : 'Open a listing to buy, rent, swap, make an offer, try on, or message the seller.'}</p>
          </div>
        </div>

        {loading && page === 1 ? (
          <div className="listing-grid browse-listing-grid">
            {Array.from({ length: 9 }, (_, index) => <div key={index} className="skeleton-card" />)}
          </div>
        ) : loadError && page === 1 ? (
          <PageState
            title="Marketplace unavailable"
            copy={loadError}
            action={(
              <div className="state-action-row">
                <button type="button" className="secondary-button small" onClick={() => setReloadKey((key) => key + 1)}>Try again</button>
                <button type="button" className="primary-button small" onClick={() => setFilters(baseFilters)}>Reset filters</button>
              </div>
            )}
          />
        ) : listings.length === 0 ? (
          <PageState
            title="No pieces match those filters"
            copy="Relax one filter or clear the price range to bring more listings back into the rack."
            action={<button type="button" className="secondary-button small" onClick={() => setFilters(baseFilters)}>Reset filters</button>}
          />
        ) : (
          <>
            <div className="listing-grid browse-listing-grid">
              {listings.map((listing) => (
                <ListingCard key={listing.id} listing={listing} preferredMode={filters.available_for || null} />
              ))}
            </div>
            {meta.page < meta.total_pages && (
              <div className="load-more-row">
                <button
                  type="button"
                  className="secondary-button"
                  disabled={loading}
                  onClick={() => setFilters((current) => ({ ...current, page: Number(current.page || 1) + 1 }))}
                >
                  {loading ? 'Loading...' : 'Load more'}
                </button>
              </div>
            )}
          </>
        )}

        <section className="browse-trust-strip">
          <div>
            <ShieldCheck size={19} />
            <strong>Escrow Protected</strong>
            <span>Payment is held until receipt is confirmed.</span>
          </div>
          <div>
            <Camera size={19} />
            <strong>Condition Verified</strong>
            <span>Front, back, and proof photos are required.</span>
          </div>
          <div>
            <Clock size={19} />
            <strong>24hr Return Window</strong>
            <span>Raise issues before escrow is released.</span>
          </div>
          <div>
            <RotateCcw size={19} />
            <strong>Buy, Rent, Swap</strong>
            <span>Every mode uses the same protected workflow.</span>
          </div>
        </section>
      </section>
    </main>
  );
};

export default Home;
