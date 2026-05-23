import { CalendarDays, EyeOff, MapPin, MessageCircle, Pencil, Repeat2, RotateCcw, Ruler, ShieldCheck, Sparkles, Store, Trash2, UsersRound } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import ConditionBadge from '../components/ConditionBadge';
import ListingCard from '../components/ListingCard';
import PageState from '../components/PageState';
import TryOnModal from '../components/TryOnModal';
import TrustScore from '../components/TrustScore';
import WishlistButton from '../components/WishlistButton';
import { useAuth } from '../context/AuthContext';
import { useRazorpay } from '../hooks/useRazorpay';
import api from '../lib/api';
import { avatarFor, formatMoney, genderTargetLabel, getListingPriceDisplay } from '../utils/constants';
import { applyImageFallback } from '../utils/imageFallback';
import { addDaysIso, dateOnlyIso, rentalPriceSummary } from '../utils/rentalDates';
import { addRecentlyViewedListing, shouldPostListingView } from '../utils/recentlyViewed';

const modeLabels = {
  buy: 'Buy',
  rental: 'Rent',
  swap: 'Swap'
};

const ListingDetail = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const requestedMode = searchParams.get('mode');
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { payTransaction } = useRazorpay();
  const [listing, setListing] = useState(null);
  const [sellerListings, setSellerListings] = useState([]);
  const [relatedListings, setRelatedListings] = useState([]);
  const [activeImage, setActiveImage] = useState(0);
  const [activeMode, setActiveMode] = useState('buy');
  const [tryon, setTryon] = useState(false);
  const [offer, setOffer] = useState('');
  const [acceptedOffer, setAcceptedOffer] = useState(null);
  const [busy, setBusy] = useState(false);
  const [chatBusy, setChatBusy] = useState(false);
  const [loadError, setLoadError] = useState('');
  const today = dateOnlyIso();
  const [rentalDates, setRentalDates] = useState({
    start_date: addDaysIso(today, 1),
    end_date: addDaysIso(today, 3)
  });

  const fetchListing = () => {
    api.get(`/api/listings/${id}`).then(({ data }) => {
      setListing(data);
      setLoadError('');
      const urlMode = ['buy', 'rental', 'swap'].includes(requestedMode) ? requestedMode : null;
      const firstMode = urlMode && data.available_for?.includes(urlMode)
        ? urlMode
        : ['buy', 'rental', 'swap'].find((mode) => data.available_for?.includes(mode)) || 'buy';
      setActiveMode((current) => data.available_for?.includes(current) ? current : firstMode);
      addRecentlyViewedListing(data.id);
      api.get(`/api/storefront/${data.seller_id}`)
        .then(({ data: store }) => setSellerListings((store.listings || []).filter((item) => item.id !== data.id).slice(0, 4)))
        .catch(() => setSellerListings([]));
      Promise.allSettled([
        api.get(`/api/listings?category=${encodeURIComponent(data.category || '')}&limit=10`),
        api.get('/api/listings/trending?limit=12')
      ]).then(([categoryRes, trendingRes]) => {
        const categoryRows = categoryRes.status === 'fulfilled' ? categoryRes.value.data?.listings || [] : [];
        const trendingRows = trendingRes.status === 'fulfilled' ? trendingRes.value.data || [] : [];
        const seen = new Set([data.id]);
        const combined = [...categoryRows, ...trendingRows].filter((item) => {
          if (!item?.id || seen.has(item.id)) return false;
          seen.add(item.id);
          return true;
        });
        setRelatedListings(combined.slice(0, 8));
      }).catch(() => setRelatedListings([]));
    }).catch((error) => {
      setLoadError(error.response?.data?.error?.message || 'This listing could not be loaded.');
    });
  };

  useEffect(() => {
    fetchListing();
  }, [id, requestedMode]);

  useEffect(() => {
    if (!listing?.id) return;
    if (!shouldPostListingView(listing.id)) return;
    api.post(`/api/listings/${listing.id}/view`).catch(() => {});
  }, [listing?.id]);

  useEffect(() => {
    if (!user) {
      setAcceptedOffer(null);
      return;
    }
    api.get(`/api/offers/checkout/${id}`)
      .then(({ data }) => setAcceptedOffer(data || null))
      .catch(() => setAcceptedOffer(null));
  }, [id, user?.id]);

  const startCheckout = async (offerId = null) => {
    if (authLoading) return toast('Checking your session...');
    if (!user) {
      toast.error('Log in before checkout');
      return navigate('/login');
    }
    if (listing.seller_id === user.id) return toast.error('You cannot buy your own listing');
    setBusy(true);
    try {
      const { data: txn } = await api.post('/api/transactions', {
        listing_id: listing.id,
        type: 'buy',
        delivery_type: 'meetup',
        ...(offerId && { offer_id: offerId })
      });
      await payTransaction(txn.id, () => navigate(`/order/${txn.id}`));
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not start checkout');
    } finally {
      setBusy(false);
    }
  };

  const startChat = async () => {
    if (authLoading) return toast('Checking your session...');
    if (!user) {
      toast.error('Log in to message the seller');
      return navigate('/login');
    }
    if (listing.seller_id === user.id) return toast.error('This is your listing');
    if (!listing.seller_id || !listing.id) return toast.error('Listing is still loading');
    setChatBusy(true);
    try {
      const { data } = await api.post('/api/chat/conversations', { other_user_id: listing.seller_id, listing_id: listing.id });
      if (!data?.id) throw new Error('Conversation was not created');
      navigate(`/chat/${data.id}`);
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not open message thread');
    } finally {
      setChatBusy(false);
    }
  };

  const makeOffer = async (event) => {
    event.preventDefault();
    if (authLoading) return toast('Checking your session...');
    if (!user) {
      toast.error('Log in to make an offer');
      return navigate('/login');
    }
    if (listing.seller_id === user.id) return toast.error('You cannot make an offer on your own listing');
    await api.post('/api/offers', { listing_id: listing.id, amount: Number(offer) });
    setOffer('');
    toast.success('Offer sent');
  };

  const delistListing = async () => {
    if (typeof window !== 'undefined' && !window.confirm('Delist this item? It will be hidden from Browse but you can edit and relist it later.')) {
      return;
    }
    setBusy(true);
    try {
      const { data } = await api.put(`/api/listings/${listing.id}/delist`);
      setListing((current) => ({ ...current, ...data }));
      toast.success('Listing delisted');
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not delist listing');
    } finally {
      setBusy(false);
    }
  };

  const relistListing = async () => {
    setBusy(true);
    try {
      const { data } = await api.put(`/api/listings/${listing.id}/relist`);
      setListing((current) => ({ ...current, ...data }));
      toast.success('Listing is active again');
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not relist listing');
    } finally {
      setBusy(false);
    }
  };

  const removeListing = async () => {
    if (typeof window !== 'undefined' && !window.confirm('Permanently remove this listing? This cannot be undone.')) {
      return;
    }
    setBusy(true);
    try {
      await api.delete(`/api/listings/${listing.id}`);
      toast.success('Listing permanently removed');
      navigate('/dashboard');
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not remove listing');
    } finally {
      setBusy(false);
    }
  };

  const rentalSummary = useMemo(() => rentalPriceSummary({
    startDate: rentalDates.start_date,
    endDate: rentalDates.end_date,
    pricePerDay: listing?.rental_price_per_day,
    deposit: listing?.rental_deposit
  }), [listing?.rental_price_per_day, listing?.rental_deposit, rentalDates.end_date, rentalDates.start_date]);

  if (!listing && loadError) {
    return (
      <main className="page-shell state-shell">
        <PageState
          title="Listing unavailable"
          copy={loadError}
          action={<button type="button" className="secondary-button" onClick={fetchListing}>Retry</button>}
        />
      </main>
    );
  }
  if (!listing) return <main className="page-shell state-shell"><PageState loading title="Loading listing" copy="Fetching item photos, seller trust, and transaction options." /></main>;
  const seller = listing.seller || {};
  const enabledModes = ['buy', 'rental', 'swap'].filter((mode) => listing.available_for?.includes(mode));
  const isOwner = !authLoading && listing.seller_id === user?.id;
  const priceDisplay = getListingPriceDisplay(listing, activeMode);

  return (
    <main className="listing-detail-page detail-page page-shell">
      <section className="listing-detail-grid">
        <div className="listing-detail-left">
          <section className="detail-gallery">
            <img className="hero-photo" src={listing.images?.[activeImage] || undefined} alt={listing.title} onError={(event) => applyImageFallback(event, listing.title)} />
            <div className="thumb-row">
              {listing.images?.slice(0, 6).map((image, index) => (
                <button key={`${image}-${index}`} type="button" className={index === activeImage ? 'selected' : ''} onClick={() => setActiveImage(index)}>
                  <img src={image} alt={`${listing.title} proof ${index + 1}`} onError={(event) => applyImageFallback(event, listing.title)} />
                </button>
              ))}
            </div>
          </section>

          <section className="proof-panel">
            <div>
              <span>Condition proof</span>
              <h2>Grade and photo evidence</h2>
              <p>{listing.condition_suggestion && listing.condition_suggestion !== listing.condition
                ? `AI grading suggests Grade ${listing.condition_suggestion}. Review all proof photos before checkout.`
                : `AI grading is consistent with Grade ${listing.condition}.`}</p>
            </div>
            <ConditionBadge condition={listing.condition} suggestion={listing.condition_suggestion} />
          </section>

          <section className="seller-trust-panel">
            <img src={seller.avatar_url || avatarFor(seller.name)} alt={seller.name || 'Seller'} onError={(event) => applyImageFallback(event, seller.name || 'Seller')} />
            <div>
              <span>Seller</span>
              <Link to={`/storefront/${listing.seller_id}`}>{seller.name || 'Seller'}</Link>
              <p>{seller.bio || 'Curated pre-loved pieces with marketplace protection.'}</p>
            </div>
            <div className="seller-trust-score">
              <TrustScore score={seller.trust_score} />
              {seller.verified && <span className="status-badge good">Verified</span>}
              <Link to={`/storefront/${listing.seller_id}`}>View storefront</Link>
            </div>
          </section>
        </div>

        <aside className="listing-action-panel">
          <div className="mode-badge-row">
            {enabledModes.map((mode) => <span key={mode} className={`mode-badge mode-${mode}`}>{modeLabels[mode]}</span>)}
          </div>
          <h1>{listing.title}</h1>
          <div className="detail-price-line">
            <div>
              <span className="detail-price-label">{priceDisplay.label}</span>
              <strong>
                {priceDisplay.primary}
                {priceDisplay.suffix && <span className="price-suffix">{priceDisplay.suffix}</span>}
              </strong>
              {priceDisplay.oldPrice && <span className="old-price">{priceDisplay.oldPrice}</span>}
              {priceDisplay.secondary && <small className="detail-price-note">{priceDisplay.secondary}</small>}
            </div>
            <ConditionBadge condition={listing.condition} compact />
          </div>

          <div className="item-meta-grid">
            <span><Store size={16} /> {listing.category}</span>
            <span><UsersRound size={16} /> {genderTargetLabel(listing.gender_target)}</span>
            <span><Ruler size={16} /> Size {listing.size}</span>
            <span><ShieldCheck size={16} /> Grade {listing.condition}</span>
            <span><MapPin size={16} /> {listing.locality || seller.locality || 'Local seller'}</span>
          </div>

          <p className="detail-description">{listing.description}</p>

          {isOwner ? (
            <section className="owner-listing-notice">
              <Store size={20} />
              <div>
                <strong>This is your listing</strong>
                <p>Buyer actions are hidden here. Use the seller tools to track offers, orders, and listing performance.</p>
              </div>
              <div>
                <Link className="primary-button small" to="/dashboard">Seller dashboard</Link>
                <Link className="secondary-button small" to="/offers">Offers</Link>
                {!['sold', 'reserved', 'rented'].includes(listing.status) && (
                  <Link className="secondary-button small" to={`/listing/${listing.id}/edit`}>
                    <Pencil size={15} /> Edit
                  </Link>
                )}
                {listing.status === 'active' && (
                  <button className="secondary-button small" type="button" disabled={busy} onClick={delistListing}>
                    <EyeOff size={15} /> Delist
                  </button>
                )}
                {listing.status === 'delisted' && (
                  <button className="secondary-button small" type="button" disabled={busy} onClick={relistListing}>
                    <RotateCcw size={15} /> Relist
                  </button>
                )}
                {!['sold', 'reserved', 'rented'].includes(listing.status) && (
                  <button className="secondary-button danger small" type="button" disabled={busy} onClick={removeListing}>
                    <Trash2 size={15} /> Remove
                  </button>
                )}
              </div>
            </section>
          ) : (
            <>
              <div className="action-mode-tabs">
                {enabledModes.map((mode) => (
                  <button key={mode} type="button" className={activeMode === mode ? 'selected' : ''} onClick={() => setActiveMode(mode)}>{modeLabels[mode]}</button>
                ))}
              </div>

              {activeMode === 'buy' && (
                <section className="mode-action-card">
                  <p><ShieldCheck size={16} /> Payment is held securely until the handoff or delivery is confirmed.</p>
                  {acceptedOffer && (
                    <div className="accepted-offer">
                      <span>Accepted offer</span>
                      <strong>{formatMoney(acceptedOffer.checkout_amount)}</strong>
                      <button className="primary-button small" disabled={busy} onClick={() => startCheckout(acceptedOffer.id)}>Checkout</button>
                    </div>
                  )}
                  <button className="primary-button full" disabled={busy || listing.status !== 'active'} onClick={() => startCheckout()}>Buy now</button>
                  <form className="offer-box" onSubmit={makeOffer}>
                    <input type="number" min="1" value={offer} onChange={(event) => setOffer(event.target.value)} placeholder="Make an offer" />
                    <button className="secondary-button">Send</button>
                  </form>
                </section>
              )}

              {activeMode === 'rental' && (
                <section className="mode-action-card">
                  <div className="rental-rate-grid">
                    <span>Daily rate <strong>{formatMoney(listing.rental_price_per_day)}</strong></span>
                    <span>Deposit <strong>{formatMoney(listing.rental_deposit)}</strong></span>
                  </div>
                  <div className="form-grid">
                    <label>Start<input type="date" min={today} value={rentalDates.start_date} onChange={(event) => setRentalDates({ ...rentalDates, start_date: event.target.value })} /></label>
                    <label>End<input type="date" min={addDaysIso(rentalDates.start_date || today, 1)} value={rentalDates.end_date} onChange={(event) => setRentalDates({ ...rentalDates, end_date: event.target.value })} /></label>
                  </div>
                  <div className="price-breakdown compact">
                    <span>{rentalSummary.days || 0} days <strong>{formatMoney(rentalSummary.rent)}</strong></span>
                    <span>Total held <strong>{formatMoney(rentalSummary.total)}</strong></span>
                  </div>
                  <Link className="primary-button full" to={`/rental/${listing.id}`}><CalendarDays size={16} /> Book rental</Link>
                </section>
              )}

              {activeMode === 'swap' && (
                <section className="mode-action-card">
                  <p><Repeat2 size={16} /> Both items are valued. Any gap and deposit are settled through escrow.</p>
                  <div className="status-panel info">
                    <span>Target item value</span>
                    <strong>{formatMoney(listing.price)}</strong>
                  </div>
                  <Link className="primary-button full" to={`/swap?target=${listing.id}`}>Propose a swap</Link>
                </section>
              )}

              <div className="secondary-action-grid">
                <button className="secondary-button" type="button" disabled={chatBusy} onClick={startChat}>
                  <MessageCircle size={17} /> {chatBusy ? 'Opening...' : 'Message'}
                </button>
                <WishlistButton listingId={listing.id} ownerId={listing.seller_id} className="secondary-button" showLabel />
                <button className="secondary-button" onClick={() => setTryon(true)}><Sparkles size={17} /> Try on</button>
              </div>
            </>
          )}
        </aside>
        <section className="listing-lower-content">
          {sellerListings.length > 0 && (
            <section className="seller-more-section">
              <div className="section-heading inline">
                <div>
                  <h2>More from this seller</h2>
                  <p>Other active pieces from this wardrobe.</p>
                </div>
                <Link className="secondary-button small" to={`/storefront/${listing.seller_id}`}>View storefront</Link>
              </div>
              <div className="mini-listing-row">
                {sellerListings.map((item) => <ListingCard key={item.id} listing={item} />)}
              </div>
            </section>
          )}

          <section className="listing-discovery-section">
            <div className="section-heading inline">
              <div>
                <h2>Recommended next</h2>
                <p>Similar and trending active pieces to keep browsing after this item.</p>
              </div>
              <Link className="secondary-button small" to="/">Browse marketplace</Link>
            </div>
            {relatedListings.length > 0 ? (
              <div className="listing-discovery-grid">
                {relatedListings.map((item) => <ListingCard key={item.id} listing={item} />)}
              </div>
            ) : (
              <PageState
                compact
                title="No recommendations yet"
                copy="Browse the marketplace to discover more active pieces."
                action={<Link className="primary-button small" to="/">Browse pieces</Link>}
              />
            )}
          </section>
        </section>
      </section>

      {tryon && <TryOnModal listing={listing} onClose={() => setTryon(false)} />}
    </main>
  );
};

export default ListingDetail;
