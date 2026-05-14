import { ArrowRight, Camera, CheckCircle2, Download, ImagePlus, Search, Shirt, Sparkles, Wand2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import ListingCard from '../components/ListingCard';
import PageState from '../components/PageState';
import api from '../lib/api';
import { fileToBase64, formatMoney } from '../utils/constants';
import { applyImageFallback } from '../utils/imageFallback';
import { tryOnBadges, tryOnErrorMessage, tryOnToastMessage } from '../utils/tryonStatus';

const hideBrokenImage = (event) => {
  applyImageFallback(event);
};

const studioSteps = [
  ['01', 'Pick a piece', 'Use trending marketplace items or jump from a listing detail page.', Search],
  ['02', 'Add your photo', 'Choose a saved body photo or upload one for this session.', Camera],
  ['03', 'Generate fit', 'Review the output, save feedback, then continue to listing actions.', Wand2]
];

const searchableListingText = (item) => [
  item.title,
  item.description,
  item.category,
  item.size,
  item.condition,
  item.condition_suggestion,
  item.locality,
  item.city,
  item.location,
  item.seller?.name,
  item.seller?.locality,
  item.seller?.city,
  Array.isArray(item.available_for) ? item.available_for.join(' ') : item.available_for,
  Array.isArray(item.tags) ? item.tags.join(' ') : item.tags
].filter(Boolean).join(' ').toLowerCase();

const TryOnStudio = () => {
  const [listings, setListings] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [history, setHistory] = useState([]);
  const [selectedListing, setSelectedListing] = useState(null);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [uploadBase64, setUploadBase64] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [result, setResult] = useState(null);
  const [rackSearch, setRackSearch] = useState('');

  const load = async () => {
    setLoading(true);
    setLoadError('');
    const [listingRes, photoRes, historyRes] = await Promise.allSettled([
      api.get('/api/listings?limit=60&sort=views&order=desc'),
      api.get('/api/user-photos'),
      api.get('/api/tryon/history')
    ]);

    const nextListings = listingRes.status === 'fulfilled' ? listingRes.value.data?.listings || listingRes.value.data || [] : [];
    const nextPhotos = photoRes.status === 'fulfilled' ? photoRes.value.data || [] : [];
    const nextHistory = historyRes.status === 'fulfilled' ? historyRes.value.data || [] : [];
    const failedLoads = [listingRes, photoRes, historyRes].filter((item) => item.status === 'rejected').length;

    setListings(nextListings);
    setPhotos(nextPhotos);
    setHistory(nextHistory);
    setSelectedListing((current) => current || nextListings?.[0] || null);
    setSelectedPhoto((current) => {
      if (current) return current;
      const firstPhoto = nextPhotos?.[0];
      return firstPhoto ? { ...firstPhoto, type: 'saved', url: firstPhoto.signed_url } : null;
    });
    if (failedLoads) {
      setLoadError(failedLoads === 3
        ? 'Try-on studio data could not be loaded right now.'
        : 'Some try-on data could not be loaded. Retry to refresh the rack, photos, and history.');
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const previewPhoto = useMemo(() => selectedPhoto?.url || selectedPhoto?.signed_url, [selectedPhoto]);
  const filteredListings = useMemo(() => {
    const term = rackSearch.trim().toLowerCase();
    if (!term) return listings;
    return listings.filter((item) => searchableListingText(item).includes(term));
  }, [listings, rackSearch]);

  const pickFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const base64 = await fileToBase64(file);
    setUploadBase64(base64);
    setSelectedPhoto({ type: 'upload', url: URL.createObjectURL(file), label: file.name });
    setResult(null);
  };

  const runTryOn = async () => {
    if (!selectedListing) return toast.error('Choose an item first');
    if (!selectedPhoto) return toast.error('Choose or upload your photo');
    setBusy(true);
    try {
      const { data } = await api.post('/api/tryon', {
        listing_id: selectedListing.id,
        user_photo_path: selectedPhoto.type === 'saved' ? selectedPhoto.storage_path : undefined,
        user_photo_base64: selectedPhoto.type === 'upload' ? uploadBase64 : undefined
      });
      setResult(data);
      toast.success(tryOnToastMessage(data));
      api.get('/api/tryon/history').then(({ data: rows }) => setHistory(rows || [])).catch(() => {});
    } catch (error) {
      toast.error(tryOnErrorMessage(error, selectedPhoto));
      if (selectedPhoto?.type === 'saved' && error.response?.status === 400) {
        setSelectedPhoto(null);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="studio-page">
      <section className="studio-hero">
        <div className="page-shell studio-hero-grid">
          <div>
            <h1>Try-on studio</h1>
            <p>Pair your saved photo with marketplace pieces before you make an offer, rent, or checkout.</p>
            <div className="hero-actions studio-hero-actions">
              <a className="primary-button large" href="#tryon-workspace"><Sparkles size={17} /> Start try-on</a>
              <Link className="secondary-button inverse large" to="/?mode=rental#marketplace"><Camera size={17} /> Browse rentable pieces</Link>
            </div>
          </div>
          <div className="studio-status">
            <span><strong>{photos.length}</strong> saved photos</span>
            <span><strong>{history.length}</strong> try-ons</span>
          </div>
        </div>

        <div className="page-shell studio-flow-strip studio-hero-flow">
          {studioSteps.map(([number, title, copy, Icon]) => (
            <article key={title}>
              <span>{number}</span>
              <Icon size={20} />
              <div>
                <strong>{title}</strong>
                <p>{copy}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {loadError && (
        <section className="page-shell">
          <PageState
            compact
            title="Try-on data issue"
            copy={loadError}
            action={<button type="button" className="secondary-button small" onClick={load}>Try again</button>}
          />
        </section>
      )}

      <section className="page-shell studio-layout" id="tryon-workspace">
        <aside className="studio-picker">
          <div className="section-heading inline studio-rack-heading">
            <div>
              <h2>Marketplace rack</h2>
              <p>{listings.length ? `${filteredListings.length} of ${listings.length} try-on-ready pieces shown.` : 'Pick from marketplace pieces or open try-on from a listing detail page.'}</p>
            </div>
            <div className="studio-rack-actions">
              <label className="studio-rack-search">
                <Search size={17} />
                <input
                  type="search"
                  value={rackSearch}
                  onChange={(event) => setRackSearch(event.target.value)}
                  placeholder="Search title, category, city..."
                />
              </label>
              <Link className="secondary-button small" to="/">Browse all</Link>
            </div>
          </div>
          <div className="studio-listings">
            {loading ? (
              <PageState compact loading title="Loading rack" copy="Preparing try-on-ready marketplace pieces." />
            ) : filteredListings.map((listing) => (
              <button key={listing.id} type="button" className={selectedListing?.id === listing.id ? 'selected' : ''} onClick={() => {
                setSelectedListing(listing);
                setResult(null);
              }}>
                <img src={listing.images?.[0]} alt={listing.title} onError={hideBrokenImage} />
                <span>{listing.title}</span>
                <strong>{formatMoney(listing.price)}</strong>
              </button>
            ))}
            {!loading && filteredListings.length === 0 && (
              <div className="studio-rack-empty">
                <Search size={22} />
                <strong>{listings.length ? 'No matching pieces' : 'No rack items yet'}</strong>
                <span>{listings.length ? 'Clear or change the search term to see more pieces.' : 'Browse the marketplace and open try-on from a listing, or come back after pieces are available.'}</span>
                {listings.length ? (
                  <button className="secondary-button small" type="button" onClick={() => setRackSearch('')}>Clear search</button>
                ) : (
                  <Link className="secondary-button small" to="/">Browse marketplace</Link>
                )}
              </div>
            )}
          </div>
        </aside>

        <section className="studio-stage">
          <div className="studio-stage-head">
            <div>
              <span>Active session</span>
              <h2>{selectedListing?.title || 'Choose an item to begin'}</h2>
              <p>{selectedListing ? `${formatMoney(selectedListing.price)} / ${selectedListing.category || 'Marketplace item'} / Grade ${selectedListing.condition || '-'}` : 'Select a marketplace piece and pair it with a body photo.'}</p>
            </div>
            <div className="studio-stage-actions">
              {selectedListing && <Link to={`/listing/${selectedListing.id}`} className="secondary-button small">View listing <ArrowRight size={15} /></Link>}
              <Link to="/offers" className="secondary-button small">Offers desk</Link>
            </div>
          </div>

          {!selectedListing ? (
            <div className="tryon-frame tryon-frame-empty">
              <div className="studio-empty-stage">
                <Shirt size={42} />
                <h3>Choose a marketplace piece first</h3>
                <p>Try-on starts from a listing photo. Browse available pieces, then return here with the item selected.</p>
                <Link className="primary-button small" to="/">Browse marketplace</Link>
              </div>
            </div>
          ) : (
            <div className="tryon-frame">
              <div>
                <span>Marketplace piece</span>
                <img src={selectedListing.images?.[0]} alt={selectedListing.title} onError={hideBrokenImage} />
              </div>
              <div>
                <span>Your photo</span>
                {previewPhoto ? <img src={previewPhoto} alt={selectedPhoto?.label || 'Selected user'} onError={hideBrokenImage} /> : <div className="empty-photo"><Camera size={34} /></div>}
              </div>
              <div className="result-panel">
                <span>Generated fit</span>
                {result?.result_url ? <img src={result.result_url} alt="Try-on result" onError={hideBrokenImage} /> : <div className="empty-photo"><Sparkles size={34} /> {busy ? 'Generating fit...' : 'Ready when you are'}</div>}
              </div>
            </div>
          )}

          <div className="studio-controls">
            <div className="studio-control-head">
              <div>
                <h3>Body photo source</h3>
                <p>Saved photos stay reusable; uploads are attached to this try-on request.</p>
              </div>
              {selectedPhoto && <span><CheckCircle2 size={15} /> Photo selected</span>}
            </div>
            <div className="photo-strip">
              {photos.map((photo) => (
                <button key={photo.id} type="button" className={selectedPhoto?.id === photo.id ? 'selected' : ''} onClick={() => {
                  setSelectedPhoto({ ...photo, type: 'saved', url: photo.signed_url });
                  setResult(null);
                }}>
                  <img src={photo.signed_url} alt={photo.label} onError={hideBrokenImage} />
                </button>
              ))}
              <label className="upload-tile">
                <ImagePlus size={18} /> Upload
                <input type="file" accept="image/*" onChange={pickFile} hidden />
              </label>
            </div>

            <div className="action-row">
              <button type="button" className="primary-button" disabled={busy || !selectedListing || !selectedPhoto} onClick={runTryOn}>
                <Sparkles size={17} /> {busy ? 'Generating fit...' : 'Generate try-on'}
              </button>
              {result?.result_url && <a className="secondary-button" href={result.result_url} download><Download size={16} /> Download</a>}
              {selectedListing && <Link to={`/listing/${selectedListing.id}`} className="secondary-button">Continue to listing</Link>}
            </div>

            {result?.result_url && (
              <div className="chip-row center">
                {tryOnBadges(result).map((badge) => (
                  <span key={badge.label} className={`badge ${badge.tone}`.trim()}>{badge.label}</span>
                ))}
              </div>
            )}

          </div>
        </section>

        <aside className="studio-history studio-session-panel">
          <div className="section-heading inline">
            <h2>Session panel</h2>
          </div>
          {selectedListing && (
            <div className="session-listing-card">
              <img src={selectedListing.images?.[0]} alt={selectedListing.title} onError={hideBrokenImage} />
              <div>
                <span>Selected piece</span>
                <strong>{selectedListing.title}</strong>
                <small>{formatMoney(selectedListing.price)}</small>
              </div>
            </div>
          )}
          <div className="session-checklist">
            <span className={selectedListing ? 'done' : ''}>Item selected</span>
            <span className={selectedPhoto ? 'done' : ''}>Photo selected</span>
            <span className={result?.result_url ? 'done' : ''}>Fit generated</span>
          </div>
          <div className="section-heading inline compact-heading">
            <h2>Recent fits</h2>
          </div>
          <div className="history-stack">
            {history.slice(0, 6).map((item) => (
              <button key={item.id} type="button" onClick={() => {
                setResult(item);
                if (item.listing) setSelectedListing(item.listing);
              }}>
                <img src={item.result_url || item.listing?.images?.[0]} alt={item.listing?.title || 'Try-on'} onError={hideBrokenImage} />
                <span>{item.listing?.title || 'Try-on result'}</span>
              </button>
            ))}
            {history.length === 0 && (
              <div className="studio-history-empty">
                <strong>No saved fits</strong>
                <span>Generate a try-on and your recent results will stay here.</span>
              </div>
            )}
          </div>
        </aside>
      </section>

      {selectedListing && (
        <section className="page-shell studio-recommendation">
          <div className="section-heading">
            <div>
              <h2>Selected item</h2>
              <p>Open the listing when you are ready to message, offer, rent, or checkout.</p>
            </div>
          </div>
          <div className="studio-card-wrap">
            <ListingCard listing={selectedListing} />
          </div>
        </section>
      )}
    </main>
  );
};

export default TryOnStudio;
