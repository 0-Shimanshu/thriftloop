import { CheckCircle2, Upload, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate, useParams } from 'react-router-dom';
import PhotoGuidelines from '../components/PhotoGuidelines';
import api from '../lib/api';
import { CATEGORIES, CONDITIONS, formatMoney, GENDER_TARGETS, genderTargetLabel, LOCALITIES, prepareListingImageUpload, SIZES } from '../utils/constants';
import { applyImageFallback } from '../utils/imageFallback';
import { listingModeError } from '../utils/listingAvailability';

const pricePositionLabel = {
  below_range: 'Below range',
  within_range: 'Within range',
  above_range: 'Above range',
  unset: 'No price set'
};

const priceSourceLabel = {
  historical_sales: 'Based on completed sales with this category and grade',
  category_defaults: 'Using category fallback until enough sales exist'
};

const proofSlots = [
  { label: 'Front view', copy: 'Full item from the front' },
  { label: 'Back view', copy: 'Full item from the back' },
  { label: 'Defect/detail', copy: 'Damage, fabric texture, or tag' }
];

const listingModes = [
  ['buy', 'Buy'],
  ['swap', 'Swap'],
  ['rental', 'Rent']
];

const CreateListing = () => {
  const navigate = useNavigate();
  const { id: editId } = useParams();
  const isEditMode = Boolean(editId);
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'tops',
    size: 'M',
    condition: 'B',
    gender_target: 'unisex',
    price: '',
    locality: LOCALITIES[0],
    available_for: ['buy'],
    rental_price_per_day: '',
    rental_deposit: '',
    tags: ''
  });
  const [photos, setPhotos] = useState([]);
  const [busy, setBusy] = useState(false);
  const [loadingListing, setLoadingListing] = useState(Boolean(editId));
  const [listingStatus, setListingStatus] = useState('');
  const [priceSuggestion, setPriceSuggestion] = useState(null);
  const modeError = listingModeError(form.available_for);
  const needsListingValue = form.available_for.some((mode) => mode === 'buy' || mode === 'swap');
  const hasRentalMode = form.available_for.includes('rental');
  const hasListingValue = Number(form.price) > 0;
  const hasRentalPricing = !hasRentalMode || (Number(form.rental_price_per_day) > 0 && Number(form.rental_deposit) > 0);
  const detailsReady = Boolean(form.title.trim() && form.description.trim() && (!needsListingValue || hasListingValue) && hasRentalPricing);
  const modesReady = form.available_for.length > 0 && !modeError;
  const canSubmit = photos.length >= 3 && detailsReady && modesReady;
  const primaryPhoto = photos[0]?.url;
  const previewPrice = needsListingValue
    ? (form.price ? `${formatMoney(Number(form.price))} value` : 'Set buy/swap value')
    : (form.rental_price_per_day ? `${formatMoney(Number(form.rental_price_per_day))}/day rent` : 'Set rent/day');

  useEffect(() => {
    let alive = true;
    if (!needsListingValue) {
      setPriceSuggestion(null);
      return undefined;
    }

    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          category: form.category,
          condition: form.condition
        });
        if (form.price) params.set('price', form.price);
        const { data } = await api.get(`/api/listings/price-suggestion?${params.toString()}`);
        if (alive) setPriceSuggestion(data);
      } catch {
        if (alive) setPriceSuggestion(null);
      }
    }, 250);

    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [form.category, form.condition, form.price, needsListingValue]);

  useEffect(() => {
    if (!editId) return;
    let alive = true;
    setLoadingListing(true);
    api.get(`/api/listings/${editId}`)
      .then(({ data }) => {
        if (!alive) return;
        const availableFor = data.available_for?.length ? data.available_for : ['buy'];
        const listingNeedsValue = availableFor.some((mode) => mode === 'buy' || mode === 'swap');
        setForm({
          title: data.title || '',
          description: data.description || '',
          category: data.category || 'tops',
          size: data.size || 'M',
          condition: data.condition || 'B',
          gender_target: data.gender_target || 'unisex',
          price: listingNeedsValue && data.price ? String(data.price) : '',
          locality: data.locality || LOCALITIES[0],
          available_for: availableFor,
          rental_price_per_day: data.rental_price_per_day ? String(data.rental_price_per_day) : '',
          rental_deposit: data.rental_deposit ? String(data.rental_deposit) : '',
          tags: Array.isArray(data.tags) ? data.tags.join(', ') : ''
        });
        setPhotos((data.images || []).map((url, index) => ({
          url,
          path: data.image_paths?.[index] || url
        })));
        setListingStatus(data.status || '');
      })
      .catch((error) => {
        toast.error(error.response?.data?.error?.message || 'Could not load listing for editing');
        navigate('/dashboard');
      })
      .finally(() => {
        if (alive) setLoadingListing(false);
      });

    return () => {
      alive = false;
    };
  }, [editId, navigate]);

  const toggleMode = (mode) => {
    setForm((current) => ({
      ...current,
      available_for: current.available_for.includes(mode)
        ? current.available_for.filter((item) => item !== mode)
        : [...current.available_for, mode]
    }));
  };

  const uploadPhotos = async (event) => {
    const files = Array.from(event.target.files || []).slice(0, 8);
    if (!files.length) return;
    if (photos.length + files.length > 8) {
      event.target.value = '';
      return toast.error('Maximum 8 listing photos');
    }
    setBusy(true);
    try {
      const uploaded = [];
      for (const file of files) {
        const { imageBase64, mimeType } = await prepareListingImageUpload(file);
        const { data } = await api.post('/api/uploads/listing-image', { imageBase64, mimeType });
        uploaded.push(data);
      }
      setPhotos((current) => [...current, ...uploaded]);
      event.target.value = '';
    } catch (error) {
      const message = error.response?.data?.error?.message || 'Photo upload failed';
      toast.error(message);
      event.target.value = '';
    } finally {
      setBusy(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (photos.length < 3) return toast.error('Upload front, back, and defect/detail photos');
    if (modeError) return toast.error(modeError);
    if (needsListingValue && !hasListingValue) return toast.error('Add a buy price or swap value');
    if (hasRentalMode && !hasRentalPricing) return toast.error('Add rent per day and deposit');
    setBusy(true);
    try {
      const payload = {
        ...form,
        price: needsListingValue ? Number(form.price) : null,
        tags: form.tags.split(',').map((item) => item.trim()).filter(Boolean),
        images: photos.map((photo) => photo.url),
        image_paths: photos.map((photo) => photo.path)
      };
      const { data } = isEditMode
        ? await api.put(`/api/listings/${editId}`, payload)
        : await api.post('/api/listings', payload);
      toast.success(isEditMode ? 'Listing saved' : 'Listing created');
      navigate(`/listing/${data.id}`);
    } catch (error) {
      toast.error(error.response?.data?.error?.message || (isEditMode ? 'Could not save listing' : 'Could not create listing'));
    } finally {
      setBusy(false);
    }
  };

  if (loadingListing) {
    return (
      <main className="page-shell state-shell">
        <section className="route-loading-card">Loading listing editor...</section>
      </main>
    );
  }

  return (
    <main className="create-listing-page listing-studio-page">
      <section className="subpage-hero create-hero">
        <div className="page-shell subpage-hero-grid">
          <div>
            <h1>{isEditMode ? 'Edit your listing.' : 'List with proof built in.'}</h1>
            <p>{isEditMode
              ? 'Update the price, condition notes, photos, and modes. Delisted items can be relisted from your listing page or seller dashboard.'
              : 'Front, back, and detail photos make the item easier to trust and harder to dispute after handoff.'}</p>
          </div>
          <div className="hero-proof-stack">
            <span>3 required proof photos</span>
            <span>Buy, rent, and swap modes</span>
            <span>Price guidance before publish</span>
          </div>
        </div>
      </section>
      <form className="page-shell split-form form-page" onSubmit={submit}>
        <section className="form-panel">
          <PhotoGuidelines />
          <div className="listing-form-section-heading">
            <span>01</span>
            <div>
              <h2>Item details</h2>
              <p>Name the piece, grade the condition, and place it in the right rack.</p>
            </div>
          </div>
          <label>Title<input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required /></label>
          <label>Description<textarea rows="5" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} required /></label>
          <div className="form-grid">
            <label>Category<select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label>Size<select value={form.size} onChange={(event) => setForm({ ...form, size: event.target.value })}>{SIZES.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label>Condition<select value={form.condition} onChange={(event) => setForm({ ...form, condition: event.target.value })}>{CONDITIONS.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label>For<select value={form.gender_target} onChange={(event) => setForm({ ...form, gender_target: event.target.value })}>{GENDER_TARGETS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
            <label>Locality<select value={form.locality} onChange={(event) => setForm({ ...form, locality: event.target.value })}>{LOCALITIES.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label>Tags<input value={form.tags} onChange={(event) => setForm({ ...form, tags: event.target.value })} placeholder="vintage, cotton" /></label>
          </div>
          <div className="listing-form-section-heading compact">
            <span>02</span>
            <div>
              <h2>Price and modes</h2>
              <p>Buy and swap need an item value. Rent-only listings only need daily rent and deposit.</p>
            </div>
          </div>
          {priceSuggestion?.suggestion && (
            <div className="status-panel info price-suggestion-panel">
              <div>
                <span>Suggested value</span>
                <strong>{formatMoney(priceSuggestion.suggestion.min)} - {formatMoney(priceSuggestion.suggestion.max)}</strong>
                <small>{formatMoney(priceSuggestion.suggestion.avg)} average - {pricePositionLabel[priceSuggestion.current_price_position] || 'No price set'}</small>
                <small>{priceSourceLabel[priceSuggestion.based_on] || 'Price guide'} · {priceSuggestion.sample_size || 0} comparable sales</small>
              </div>
              <button type="button" className="secondary-button small" onClick={() => setForm((current) => ({ ...current, price: String(priceSuggestion.suggestion.avg) }))}>Use average</button>
            </div>
          )}
          <div className="mode-toggle">
            {listingModes.map(([mode, label]) => <button key={mode} type="button" className={form.available_for.includes(mode) ? 'selected' : ''} onClick={() => toggleMode(mode)}>{label}</button>)}
          </div>
          {modeError && <div className="warning-line">{modeError}</div>}
          {needsListingValue && (
            <div className="form-grid single-field-grid">
              <label>{form.available_for.includes('buy') ? 'Buy price' : 'Swap value'}<input type="number" min="1" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} required={needsListingValue} /></label>
            </div>
          )}
          {form.available_for.includes('rental') && (
            <div className="form-grid">
              <label>Rent per day<input type="number" min="1" value={form.rental_price_per_day} onChange={(event) => setForm({ ...form, rental_price_per_day: event.target.value })} required={hasRentalMode} /></label>
              <label>Deposit<input type="number" min="1" value={form.rental_deposit} onChange={(event) => setForm({ ...form, rental_deposit: event.target.value })} required={hasRentalMode} /></label>
            </div>
          )}
          {isEditMode && listingStatus === 'delisted' && (
            <div className="status-panel info">
              <span>Delisted draft</span>
              <strong>This item is hidden from Browse.</strong>
              <small>Save changes here, then use Relist from the listing page or Seller dashboard.</small>
            </div>
          )}
          <button className="primary-button" disabled={busy || !canSubmit}>{busy ? 'Working...' : (isEditMode ? 'Save changes' : 'Publish listing')}</button>
        </section>
        <section className="upload-panel">
          <div className="listing-preview-card">
            {primaryPhoto ? (
              <img src={primaryPhoto} alt={form.title || 'Listing preview'} onError={(event) => applyImageFallback(event, form.title || 'Listing preview')} />
            ) : (
              <div className="preview-photo-empty">Preview</div>
            )}
            <div>
              <span>Live listing preview</span>
              <strong>{form.title || 'Untitled thrift piece'}</strong>
              <p>{previewPrice} / {genderTargetLabel(form.gender_target)} / {form.category} / Grade {form.condition}</p>
              <small>{form.available_for.join(' + ') || 'Choose a mode'}</small>
            </div>
          </div>
          <label className="upload-drop">
            <Upload size={26} /> Upload proof photos
            <input type="file" accept="image/*" multiple hidden onChange={uploadPhotos} />
          </label>
          <div className="listing-readiness-card">
            <span className={photos.length >= 3 ? 'done' : ''}><CheckCircle2 size={15} /> Proof photos</span>
            <span className={detailsReady ? 'done' : ''}><CheckCircle2 size={15} /> Listing details</span>
            <span className={modesReady ? 'done' : ''}><CheckCircle2 size={15} /> Marketplace modes</span>
          </div>
          <div className="listing-proof-grid">
            {proofSlots.map((slot, index) => {
              const photo = photos[index];
              return (
                <div key={slot.label} className={`listing-proof-card ${photo ? 'complete' : ''}`}>
                  {photo ? (
                    <>
                      <img src={photo.url} alt={slot.label} onError={(event) => applyImageFallback(event, slot.label)} />
                      <button type="button" onClick={() => setPhotos((current) => current.filter((_, photoIndex) => photoIndex !== index))} aria-label={`Remove ${slot.label}`}>
                        <X size={15} />
                      </button>
                    </>
                  ) : (
                    <span>{index + 1}</span>
                  )}
                  <strong>{slot.label}</strong>
                  <small>{slot.copy}</small>
                </div>
              );
            })}
          </div>
          {photos.length > proofSlots.length && (
            <div className="photo-grid">
              {photos.slice(proofSlots.length).map((photo, index) => (
                <div key={photo.path} className="photo-tile">
                  <img src={photo.url} alt={`Additional listing proof ${index + 1}`} onError={(event) => applyImageFallback(event, `Additional listing proof ${index + 1}`)} />
                  <button type="button" onClick={() => setPhotos((current) => current.filter((_, photoIndex) => photoIndex !== proofSlots.length + index))} aria-label="Remove additional photo">
                    <X size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <p className="muted">{Math.min(photos.length, 3)}/3 required proof photos added. Extra photos are optional.</p>
        </section>
      </form>
    </main>
  );
};

export default CreateListing;
