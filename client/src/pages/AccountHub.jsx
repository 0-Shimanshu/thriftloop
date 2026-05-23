import { BarChart3, Camera, Heart, Leaf, MailCheck, MapPin, MessageCircle, PackageCheck, PackageSearch, ReceiptText, Save, ShieldAlert, ShieldCheck, Sparkles, Store, Truck, Upload, UserRound, UsersRound, WalletCards, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useSearchParams } from 'react-router-dom';
import ListingCard from '../components/ListingCard';
import PageState from '../components/PageState';
import SustainabilityScore from '../components/SustainabilityScore';
import TrustScore from '../components/TrustScore';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';
import { avatarFor, CATEGORIES, formatMoney, LOCALITIES, prepareListingImageUpload, SIZES } from '../utils/constants';
import { emptyDeliveryAddress, mergeDeliveryAddress } from '../utils/deliveryAddress';
import { applyImageFallback } from '../utils/imageFallback';
import { wishlistRowsToListings } from '../utils/wishlistView';

const styleOptions = ['minimal', 'vintage', 'streetwear', 'ethnic', 'formal', 'casual'];
const emptyStylePrefs = { categories: [], sizes: [], styles: [] };

const normalizeStylePrefs = (prefs = {}) => ({
  categories: Array.isArray(prefs.categories) ? prefs.categories : [],
  sizes: Array.isArray(prefs.sizes) ? prefs.sizes : [],
  styles: Array.isArray(prefs.styles) ? prefs.styles : []
});

const tabs = [
  ['overview', 'Overview', Store],
  ['wishlist', 'Wishlist', Heart],
  ['wallet', 'Wallet', WalletCards],
  ['delivery', 'Delivery', Truck],
  ['tryon', 'Try-On Photos', Camera],
  ['settings', 'Settings', UserRound]
];

const adminTabs = [
  ['overview', 'Profile', ShieldCheck],
  ['operations', 'Operations', ShieldAlert],
  ['settings', 'Settings', UserRound]
];

const adminQuickLinks = [
  ['/admin', 'Command center', 'Platform overview, live queues, and release-window controls.', ShieldCheck],
  ['/admin?tab=disputes', 'Dispute queue', 'Review evidence, choose an outcome, and trigger refund or release.', ShieldAlert],
  ['/admin?tab=trust', 'User trust', 'Audit users and apply seller verification badges.', UsersRound],
  ['/admin?tab=listings', 'Listing moderation', 'Force-delist unavailable or inappropriate marketplace posts.', PackageSearch],
  ['/admin?tab=noshow', 'No-show review', 'Resolve meetup grace timer issues and disputed handoffs.', PackageCheck]
];

const metricConfig = [
  ['buyer_held', 'Held as buyer'],
  ['seller_pending', 'Pending release'],
  ['released_to_you', 'Released'],
  ['refunded_to_you', 'Refunded']
];

const AccountHub = () => {
  const { profile, fetchProfile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [active, setActive] = useState('overview');
  const [form, setForm] = useState({ name: '', locality: '', bio: '', delivery_address: emptyDeliveryAddress, style_prefs: emptyStylePrefs });
  const [wishlist, setWishlist] = useState([]);
  const [vault, setVault] = useState({ summary: {}, ledger: [] });
  const [photos, setPhotos] = useState([]);
  const [impact, setImpact] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saveBusy, setSaveBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const isAdmin = profile?.role === 'admin';
  const visibleTabs = useMemo(() => (isAdmin ? adminTabs : tabs), [isAdmin]);

  useEffect(() => {
    if (!profile?.id) return;
    setForm({
      name: profile.name || '',
      locality: profile.locality || '',
      bio: profile.bio || '',
      delivery_address: mergeDeliveryAddress(profile.delivery_address),
      style_prefs: normalizeStylePrefs(profile.style_prefs)
    });
  }, [profile?.id]);

  const load = async () => {
    setLoading(true);
    setLoadError('');
    const [wishlistResult, vaultResult, photosResult, impactResult] = await Promise.allSettled([
      api.get('/api/wishlist'),
      api.get('/api/vault'),
      api.get('/api/user-photos'),
      api.get('/api/analytics/sustainability')
    ]);

    if (wishlistResult.status === 'fulfilled') {
      setWishlist(wishlistRowsToListings(wishlistResult.value.data || []));
    } else {
      setWishlist([]);
    }

    if (vaultResult.status === 'fulfilled') {
      setVault(vaultResult.value.data || { summary: {}, ledger: [] });
    } else {
      setVault({ summary: {}, ledger: [] });
    }

    if (photosResult.status === 'fulfilled') {
      setPhotos(photosResult.value.data || []);
    } else {
      setPhotos([]);
    }

    if (impactResult.status === 'fulfilled') {
      setImpact(impactResult.value.data);
    } else {
      setImpact(null);
    }

    const failed = [wishlistResult, vaultResult, photosResult, impactResult].some((result) => result.status === 'rejected');
    setLoadError(failed ? 'Some account sections could not refresh. You can still use the sections that loaded.' : '');
    setLoading(false);
  };

  useEffect(() => {
    if (profile?.id) load();
  }, [profile?.id]);

  const summary = vault.summary || {};
  const ledger = vault.ledger || [];
  const activeLedger = useMemo(() => ledger.filter((item) => ['held', 'release_pending', 'pending'].includes(item.escrow_status)).slice(0, 5), [ledger]);
  const recentLedger = useMemo(() => ledger.slice(0, 8), [ledger]);
  const savedPreview = wishlist.slice(0, 4);
  const setupItems = [
    Boolean(profile?.avatar_url),
    Boolean(form.bio?.trim()),
    Boolean(form.locality),
    Boolean(form.delivery_address?.address),
    photos.length > 0
  ];
  const setupDone = setupItems.filter(Boolean).length;
  const validTabKeys = useMemo(() => visibleTabs.map(([key]) => key), [visibleTabs]);

  useEffect(() => {
    const requestedTab = searchParams.get('tab');
    if (requestedTab && validTabKeys.includes(requestedTab)) {
      setActive(requestedTab);
    } else if (requestedTab && !validTabKeys.includes(requestedTab)) {
      setActive('overview');
      setSearchParams({}, { replace: true });
    } else if (!validTabKeys.includes(active)) {
      setActive('overview');
    }
  }, [searchParams, validTabKeys, active, setSearchParams]);

  const selectTab = (key) => {
    setActive(key);
    setSearchParams(key === 'overview' ? {} : { tab: key });
  };

  const setDeliveryField = (field, value) => {
    setForm((current) => ({
      ...current,
      delivery_address: {
        ...current.delivery_address,
        [field]: value
      }
    }));
  };

  const toggleStylePref = (key, value) => {
    setForm((current) => {
      const normalized = normalizeStylePrefs(current.style_prefs);
      const values = normalized[key] || [];
      return {
        ...current,
        style_prefs: {
          ...normalized,
          [key]: values.includes(value) ? values.filter((item) => item !== value) : [...values, value]
        }
      };
    });
  };

  const saveProfile = async (event) => {
    event?.preventDefault();
    setSaveBusy(true);
    try {
      await api.put('/api/auth/profile', form);
      await fetchProfile();
      toast.success('Account saved');
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not save account');
    } finally {
      setSaveBusy(false);
    }
  };

  const uploadAvatar = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setAvatarBusy(true);
    try {
      const payload = await prepareListingImageUpload(file, { maxSide: 800, quality: 0.84 });
      await api.post('/api/auth/avatar', payload);
      await fetchProfile();
      event.target.value = '';
      toast.success('Profile photo updated');
    } catch (error) {
      toast.error(error.response?.data?.error?.message || error.message || 'Could not update photo');
    } finally {
      setAvatarBusy(false);
    }
  };

  const uploadPhoto = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setPhotoBusy(true);
    try {
      const payload = await prepareListingImageUpload(file, { maxSide: 1200, quality: 0.84 });
      const { data } = await api.post('/api/user-photos', { ...payload, label: file.name });
      setPhotos((current) => [data, ...current]);
      event.target.value = '';
      toast.success('Try-on photo saved');
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not upload try-on photo');
    } finally {
      setPhotoBusy(false);
    }
  };

  const removePhoto = async (photoId) => {
    try {
      await api.delete(`/api/user-photos/${photoId}`);
      setPhotos((current) => current.filter((photo) => photo.id !== photoId));
      toast.success('Try-on photo removed');
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not remove photo');
    }
  };

  const onWishlistChange = (listingId, saved) => {
    if (saved) return;
    setWishlist((current) => current.filter((listing) => listing.id !== listingId));
  };

  const renderLedgerRow = (item) => (
    <Link key={item.id} to={`/order/${item.id}`} className="account-ledger-row">
      <img src={item.listing?.images?.[0] || undefined} alt={item.listing?.title || 'Order'} onError={(event) => applyImageFallback(event, item.listing?.title || 'Order')} />
      <span>
        <small>{item.role === 'seller' ? 'Seller side' : 'Buyer side'} - {item.type}</small>
        <strong>{item.listing?.title || 'Transaction'}</strong>
      </span>
      <span>
        <strong>{formatMoney(item.amount)}</strong>
        <small>{item.label || item.escrow_status}</small>
      </span>
    </Link>
  );

  if (!profile) {
    return <main className="page-shell state-shell"><PageState loading title="Loading account" copy="Opening your profile, wallet, saved rack, and settings." /></main>;
  }

  return (
    <main className={isAdmin ? 'account-hub-page admin-profile-page' : 'account-hub-page'}>
      <section className="account-hero">
        <div className="account-hero-inner">
          <div className="account-avatar-block">
            <img src={profile.avatar_url || avatarFor(profile.name)} alt={profile.name} onError={(event) => applyImageFallback(event, profile.name)} />
            <label className={avatarBusy ? 'busy' : ''}>
              <Camera size={15} />
              {avatarBusy ? 'Uploading' : 'Change photo'}
              <input type="file" accept="image/*" hidden disabled={avatarBusy} onChange={uploadAvatar} />
            </label>
          </div>
          <div className="account-hero-copy">
            <span>{isAdmin ? 'Admin profile' : 'Account hub'}</span>
            <h1>{profile.name}</h1>
            <p>{profile.bio || (isAdmin
              ? 'Your operator identity for reviewing disputes, listing quality, seller trust, no-show flags, and escrow handoff exceptions.'
              : 'Set your public bio so buyers know your wardrobe style, pickup area, and listing standards.')}</p>
            <div className="account-hero-meta">
              <span><MapPin size={15} /> {profile.locality || 'Locality not set'}</span>
              <span><MailCheck size={15} /> {profile.email}</span>
              {isAdmin && <span><ShieldCheck size={15} /> Platform admin</span>}
              {profile.verified && <span><ShieldCheck size={15} /> Seller verified</span>}
            </div>
          </div>
          <div className="account-score-block">
            {isAdmin ? (
              <>
                <ShieldCheck size={36} />
                <strong>Admin</strong>
                <span>operator access</span>
              </>
            ) : (
              <>
                <TrustScore score={profile.trust_score} />
                <strong>{setupDone}/5</strong>
                <span>setup complete</span>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="account-shell">
        <nav className="account-tabs" aria-label="Account sections">
          {visibleTabs.map(([key, label, Icon]) => (
            <button key={key} type="button" className={active === key ? 'selected' : ''} onClick={() => selectTab(key)}>
              <Icon size={17} />
              {label}
            </button>
          ))}
        </nav>

        {loadError && (
          <div className="account-soft-warning">
            <span>{loadError}</span>
            <button type="button" onClick={load}>Refresh</button>
          </div>
        )}

        {active === 'overview' && isAdmin && (
          <section className="account-section admin-profile-overview">
            <div className="account-section-heading">
              <div>
                <h2>Admin profile</h2>
                <p>This account is intentionally separated from buyer and seller workflows. Use it to review marketplace health, resolve edge cases, and keep the demo operations clean.</p>
              </div>
              <Link className="secondary-button" to="/admin"><ShieldCheck size={16} /> Open command center</Link>
            </div>

            <div className="admin-profile-status-row">
              <div><span>Role</span><strong>Platform administrator</strong></div>
              <div><span>Auth</span><strong>{profile.auth_provider === 'google' ? 'Google OAuth' : 'Email account'}</strong></div>
              <div><span>Email</span><strong>{profile.email_verified ? 'Verified' : 'Not verified'}</strong></div>
              <div><span>Profile</span><strong>{setupDone}/5 ready</strong></div>
            </div>

            <div className="admin-profile-command-grid">
              {adminQuickLinks.map(([to, label, copy, Icon]) => (
                <Link key={to} to={to}>
                  <Icon size={19} />
                  <span>
                    <strong>{label}</strong>
                    <small>{copy}</small>
                  </span>
                </Link>
              ))}
            </div>

            <div className="admin-profile-note">
              <ShieldAlert size={20} />
              <div>
                <strong>Admin account rule</strong>
                <p>Admin can inspect and resolve platform issues, but regular marketplace actions stay in buyer and seller accounts so the demo flow remains believable.</p>
              </div>
            </div>
          </section>
        )}

        {active === 'overview' && !isAdmin && (
          <section className="account-section account-overview">
            <div className="account-section-heading">
              <div>
                <h2>Overview</h2>
                <p>Your profile, saved rack, wallet state, impact, and next useful actions in one place.</p>
              </div>
              <Link className="secondary-button" to={`/storefront/${profile.id}`}><Store size={16} /> Public storefront</Link>
            </div>

            <div className="account-metric-line">
              <div><Heart size={18} /><strong>{wishlist.length}</strong><span>saved pieces</span></div>
              <div><WalletCards size={18} /><strong>{formatMoney(Number(summary.buyer_held || 0) + Number(summary.seller_pending || 0))}</strong><span>active escrow</span></div>
              <div><Camera size={18} /><strong>{photos.length}</strong><span>try-on photos</span></div>
              <div><PackageCheck size={18} /><strong>{ledger.length}</strong><span>orders tracked</span></div>
            </div>

            <div className="account-open-grid">
              <section className="account-open-panel">
                <div className="account-line-heading">
                  <h3>Next actions</h3>
                  <span>{setupDone}/5 complete</span>
                </div>
                <div className="account-action-list">
                  <button type="button" onClick={() => selectTab('settings')}><UserRound size={17} /><span><strong>Public profile</strong><small>Add bio, city, and style preferences.</small></span></button>
                  <button type="button" onClick={() => selectTab('delivery')}><Truck size={17} /><span><strong>Delivery defaults</strong><small>Save receiver details for Shiprocket handoffs.</small></span></button>
                  <button type="button" onClick={() => selectTab('tryon')}><Sparkles size={17} /><span><strong>Try-on photos</strong><small>Keep reusable body photos ready.</small></span></button>
                </div>
              </section>

              <section className="account-open-panel">
                <div className="account-line-heading">
                  <h3>Impact</h3>
                  <Leaf size={18} />
                </div>
                <SustainabilityScore impact={impact} />
              </section>
            </div>

            <div className="account-preview-columns">
              <section>
                <div className="account-line-heading">
                  <h3>Recent wallet activity</h3>
                  <button type="button" onClick={() => selectTab('wallet')}>View wallet</button>
                </div>
                <div className="account-ledger-list">
                  {activeLedger.length ? activeLedger.map(renderLedgerRow) : (
                    <PageState compact title="No active escrow" copy="Your open buy, rent, and swap payments will appear here." />
                  )}
                </div>
              </section>
              <section>
                <div className="account-line-heading">
                  <h3>Saved rack preview</h3>
                  <button type="button" onClick={() => selectTab('wishlist')}>View saved</button>
                </div>
                <div className="account-saved-mini">
                  {savedPreview.length ? savedPreview.map((listing) => (
                    <Link key={listing.id} to={`/listing/${listing.id}`}>
                      <img src={listing.images?.[0]} alt={listing.title} onError={(event) => applyImageFallback(event, listing.title)} />
                      <span>{listing.title}</span>
                    </Link>
                  )) : (
                    <PageState compact title="No saved pieces" copy="Save pieces from Browse to compare them here." action={<Link className="primary-button small" to="/">Browse</Link>} />
                  )}
                </div>
              </section>
            </div>
          </section>
        )}

        {active === 'operations' && isAdmin && (
          <section className="account-section admin-profile-operations">
            <div className="account-section-heading">
              <div>
                <h2>Operations map</h2>
                <p>Use this as the admin’s working profile: every link goes to the real review surface instead of mixing admin with shopping tabs.</p>
              </div>
            </div>
            <div className="admin-ops-timeline">
              {[
                ['1', 'Watch the queue', 'Start in Command center to see disputes, rentals, users, listings, and recent transactions.'],
                ['2', 'Review evidence', 'Open Disputes for original listing photos, filer proof, defense proof, notes, and escrow outcome.'],
                ['3', 'Protect trust', 'Use User trust and No-shows to keep seller badges, penalties, and meetup outcomes consistent.'],
                ['4', 'Close the loop', 'Open the transaction from the admin queue when you need the exact fulfillment state, return window, or rental return.']
              ].map(([step, title, copy]) => (
                <article key={step}>
                  <span>{step}</span>
                  <div>
                    <strong>{title}</strong>
                    <p>{copy}</p>
                  </div>
                </article>
              ))}
            </div>
            <div className="admin-profile-action-rail">
              {adminQuickLinks.slice(0, 5).map(([to, label, copy, Icon]) => (
                <Link key={to} to={to}>
                  <Icon size={18} />
                  <strong>{label}</strong>
                  <small>{copy}</small>
                </Link>
              ))}
            </div>
          </section>
        )}

        {active === 'wishlist' && !isAdmin && (
          <section className="account-section">
            <div className="account-section-heading">
              <div>
                <h2>Wishlist</h2>
                <p>Pieces you are comparing before buying, renting, swapping, or making an offer.</p>
              </div>
              <Link className="secondary-button" to="/">Browse more</Link>
            </div>
            {loading ? <PageState compact loading title="Loading saved rack" copy="Collecting saved pieces." /> : wishlist.length ? (
              <div className="browse-listing-grid account-listing-grid">
                {wishlist.map((listing) => <ListingCard key={listing.id} listing={listing} onWishlistChange={onWishlistChange} />)}
              </div>
            ) : (
              <PageState title="No saved pieces yet" copy="Use the heart button on listing cards to build your comparison rack." action={<Link className="primary-button small" to="/">Browse marketplace</Link>} />
            )}
          </section>
        )}

        {active === 'wallet' && !isAdmin && (
          <section className="account-section">
            <div className="account-section-heading">
              <div>
                <h2>Wallet & escrow ledger</h2>
                <p>Not a cash wallet: this tracks Razorpay payments, escrow holds, refunds, releases, rental deposits, and swap deposits.</p>
              </div>
              <Link className="secondary-button" to="/orders">Open orders</Link>
            </div>
            <div className="account-wallet-strip">
              {metricConfig.map(([key, label]) => (
                <div key={key}>
                  <span>{label}</span>
                  <strong>{formatMoney(summary[key] || 0)}</strong>
                </div>
              ))}
            </div>
            <div className="account-ledger-list full">
              {recentLedger.length ? recentLedger.map(renderLedgerRow) : (
                <PageState title="No wallet activity yet" copy="Buy, rent, or swap a piece to see escrow movement here." action={<Link className="primary-button small" to="/">Start browsing</Link>} />
              )}
            </div>
          </section>
        )}

        {active === 'delivery' && !isAdmin && (
          <section className="account-section account-form-section">
            <div className="account-section-heading">
              <div>
                <h2>Delivery defaults</h2>
                <p>Saved address details are used to pre-fill delivery orders. Meetup-only users can leave this blank.</p>
              </div>
            </div>
            <form className="account-line-form" onSubmit={saveProfile}>
              <label>Receiver name<input value={form.delivery_address.name} onChange={(event) => setDeliveryField('name', event.target.value)} /></label>
              <label>Phone<input value={form.delivery_address.phone} onChange={(event) => setDeliveryField('phone', event.target.value)} /></label>
              <label>Email<input type="email" value={form.delivery_address.email} onChange={(event) => setDeliveryField('email', event.target.value)} /></label>
              <label>City<input value={form.delivery_address.city} onChange={(event) => setDeliveryField('city', event.target.value)} /></label>
              <label>Pincode<input inputMode="numeric" pattern="[0-9]{6}" maxLength="6" value={form.delivery_address.pincode} onChange={(event) => setDeliveryField('pincode', event.target.value.replace(/\D/g, '').slice(0, 6))} /></label>
              <label className="full">Full delivery address<textarea rows="3" value={form.delivery_address.address} onChange={(event) => setDeliveryField('address', event.target.value)} placeholder="House number, street, landmark, area" /></label>
              <div className="account-save-line">
                <span>Used only when you choose delivery instead of meetup.</span>
                <button className="primary-button" disabled={saveBusy}><Save size={16} /> {saveBusy ? 'Saving...' : 'Save delivery'}</button>
              </div>
            </form>
          </section>
        )}

        {active === 'tryon' && !isAdmin && (
          <section className="account-section">
            <div className="account-section-heading">
              <div>
                <h2>Try-on photos</h2>
                <p>Reusable body photos stay private to your account and speed up the virtual try-on workflow.</p>
              </div>
              <label className={photoBusy ? 'secondary-button busy' : 'secondary-button'}>
                <Upload size={16} /> {photoBusy ? 'Uploading...' : 'Add photo'}
                <input type="file" accept="image/*" hidden onChange={uploadPhoto} disabled={photoBusy} />
              </label>
            </div>
            <div className="account-photo-run">
              {photos.map((photo) => (
                <div key={photo.id} className="account-photo-tile">
                  <img src={photo.signed_url || photo.url} alt={photo.label || 'Try-on photo'} onError={(event) => applyImageFallback(event, photo.label || 'Try-on photo')} />
                  <button type="button" onClick={() => removePhoto(photo.id)} aria-label="Remove try-on photo"><X size={15} /></button>
                  <span>{photo.label || 'Try-on photo'}</span>
                </div>
              ))}
              {photos.length === 0 && (
                <PageState title="No try-on photos yet" copy="Upload one reusable body photo so the try-on studio can start faster." />
              )}
            </div>
          </section>
        )}

        {active === 'settings' && (
          <section className="account-section account-form-section">
            <div className="account-section-heading">
              <div>
                <h2>{isAdmin ? 'Admin settings' : 'Settings'}</h2>
                <p>{isAdmin ? 'Update the visible admin identity used in account menus and review screens.' : 'Public profile, style preferences, account identity, and marketplace personalization.'}</p>
              </div>
            </div>
            <form className="account-line-form" onSubmit={saveProfile}>
              <label>Name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
              <label>Locality<select value={form.locality || ''} onChange={(event) => setForm({ ...form, locality: event.target.value })}><option value="">Choose locality</option>{LOCALITIES.map((city) => <option key={city}>{city}</option>)}</select></label>
              <label className="full">Bio<textarea rows="4" value={form.bio || ''} onChange={(event) => setForm({ ...form, bio: event.target.value })} /></label>
              {!isAdmin && <div className="account-pref-area full">
                {[
                  ['categories', 'Categories', CATEGORIES],
                  ['sizes', 'Sizes', SIZES],
                  ['styles', 'Vibe', styleOptions]
                ].map(([key, label, values]) => (
                  <div key={key}>
                    <span>{label}</span>
                    <div className="chip-selector">
                      {values.map((value) => (
                        <button key={value} type="button" className={form.style_prefs?.[key]?.includes(value) ? 'selected' : ''} onClick={() => toggleStylePref(key, value)}>
                          {value}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>}
              <div className="account-save-line">
                <span>Login method: {profile.auth_provider === 'google' ? 'Google OAuth' : 'Email and password'}</span>
                <button className="primary-button" disabled={saveBusy}><Save size={16} /> {saveBusy ? 'Saving...' : 'Save settings'}</button>
              </div>
            </form>
          </section>
        )}
      </section>
    </main>
  );
};

export default AccountHub;
