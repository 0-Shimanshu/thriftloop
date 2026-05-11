import { BarChart3, Camera, Mail, MailCheck, MapPin, Save, ShieldCheck, Sparkles, Store, Trash2, Upload, UserRound, WalletCards } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import PageState from '../components/PageState';
import SustainabilityScore from '../components/SustainabilityScore';
import TrustScore from '../components/TrustScore';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';
import { avatarFor, CATEGORIES, LOCALITIES, prepareListingImageUpload, SIZES } from '../utils/constants';
import { emptyDeliveryAddress, mergeDeliveryAddress } from '../utils/deliveryAddress';
import { applyImageFallback } from '../utils/imageFallback';

const styleOptions = ['minimal', 'vintage', 'streetwear', 'ethnic', 'formal', 'casual'];
const emptyStylePrefs = { categories: [], sizes: [], styles: [] };

const normalizeStylePrefs = (prefs = {}) => ({
  categories: Array.isArray(prefs.categories) ? prefs.categories : [],
  sizes: Array.isArray(prefs.sizes) ? prefs.sizes : [],
  styles: Array.isArray(prefs.styles) ? prefs.styles : []
});

const Profile = () => {
  const { profile, fetchProfile } = useAuth();
  const [form, setForm] = useState({ name: '', locality: '', bio: '', delivery_address: emptyDeliveryAddress, style_prefs: emptyStylePrefs });
  const [photos, setPhotos] = useState([]);
  const [impact, setImpact] = useState(null);
  const [photoLoadError, setPhotoLoadError] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);

  const loadPhotos = () => {
    setPhotoLoadError('');
    api.get('/api/user-photos')
      .then(({ data }) => setPhotos(data || []))
      .catch(() => {
        setPhotos([]);
        setPhotoLoadError('Could not load your try-on photo library.');
      });
  };

  useEffect(() => {
    if (!profile?.id) return;
    setForm({
      name: profile.name || '',
      locality: profile.locality || '',
      bio: profile.bio || '',
      delivery_address: mergeDeliveryAddress(profile.delivery_address),
      style_prefs: normalizeStylePrefs(profile.style_prefs)
    });
    loadPhotos();
    api.get('/api/analytics/sustainability').then(({ data }) => setImpact(data)).catch(() => {});
  }, [profile?.id]);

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
      const currentValues = current.style_prefs?.[key] || [];
      return {
        ...current,
        style_prefs: {
          ...normalizeStylePrefs(current.style_prefs),
          [key]: currentValues.includes(value)
            ? currentValues.filter((item) => item !== value)
            : [...currentValues, value]
        }
      };
    });
  };

  const save = async (event) => {
    event.preventDefault();
    setSaveBusy(true);
    try {
      await api.put('/api/auth/profile', form);
      await fetchProfile();
      toast.success('Profile saved');
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not save profile');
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
      toast.error(error.response?.data?.error?.message || error.message || 'Could not update profile photo');
    } finally {
      setAvatarBusy(false);
    }
  };

  const upload = async (event) => {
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

  const remove = async (photoId) => {
    try {
      await api.delete(`/api/user-photos/${photoId}`);
      setPhotos((current) => current.filter((photo) => photo.id !== photoId));
      toast.success('Try-on photo removed');
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not remove try-on photo');
    }
  };

  if (!profile) return <main className="page-shell state-shell"><PageState loading title="Loading profile" copy="Pulling your trust score, delivery address, and try-on photo library." /></main>;

  return (
    <main className="profile-page page-shell profile-layout">
      <aside className="profile-card">
        <div className="profile-avatar-editor">
          <img src={profile.avatar_url || avatarFor(profile.name)} alt={profile.name} onError={(event) => applyImageFallback(event, profile.name)} />
          <label className={avatarBusy ? 'avatar-upload-button busy' : 'avatar-upload-button'}>
            {avatarBusy ? <Sparkles size={15} /> : <Camera size={15} />}
            <span>{avatarBusy ? 'Uploading' : 'Photo'}</span>
            <input type="file" accept="image/*" hidden disabled={avatarBusy} onChange={uploadAvatar} />
          </label>
        </div>
        <h1>{profile.name}</h1>
        <TrustScore score={profile.trust_score} />
        <div className="chip-row center">
          {profile.email_verified && <span className="badge good"><MailCheck size={13} /> Email verified</span>}
          {profile.verified && <span className="badge good">Seller verified</span>}
        </div>
        <div className="profile-meta-stack">
          <span><Mail size={14} /> {profile.email}</span>
          <span><MapPin size={14} /> {profile.locality || 'Locality not set'}</span>
          <span><ShieldCheck size={14} /> {profile.auth_provider === 'google' ? 'Google OAuth' : 'Email account'}</span>
        </div>
        <SustainabilityScore impact={impact} />
        <div className="profile-quick-actions">
          <Link to={`/storefront/${profile.id}`}><Store size={15} /> Storefront</Link>
          <Link to="/dashboard"><BarChart3 size={15} /> Seller dashboard</Link>
          <Link to="/orders"><WalletCards size={15} /> Orders</Link>
        </div>
      </aside>

      <section className="profile-workspace form-panel">
        <div className="profile-page-heading">
          <div>
            <span>Account workspace</span>
            <h1>Profile settings</h1>
            <p>Keep your public storefront, delivery details, and try-on library ready before starting a handoff.</p>
          </div>
          <Link className="secondary-button" to={`/storefront/${profile.id}`}><Store size={16} /> View storefront</Link>
        </div>

        <form className="profile-settings-form" onSubmit={save}>
          <div className="profile-section-block">
            <div className="profile-section-heading">
              <UserRound size={18} />
              <div>
                <h2>Personal details</h2>
                <p>Shown on your listing cards, public storefront, chat, and order handoff screens.</p>
              </div>
            </div>
            <div className="form-grid">
              <label>Name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
              <label>Locality<select value={form.locality || ''} onChange={(event) => setForm({ ...form, locality: event.target.value })}><option value="">Choose locality</option>{LOCALITIES.map((city) => <option key={city}>{city}</option>)}</select></label>
            </div>
            <label>Bio<textarea rows="4" value={form.bio || ''} onChange={(event) => setForm({ ...form, bio: event.target.value })} placeholder="Describe your wardrobe style, pickup area, and what buyers can expect." /></label>
          </div>

          <div className="profile-section-block">
            <div className="profile-section-heading">
              <MapPin size={18} />
              <div>
                <h2>Saved delivery address</h2>
                <p>Used to pre-fill delivery orders. Leave it blank if you only use meetups.</p>
              </div>
            </div>
            <div className="form-grid">
              <label>Receiver name<input value={form.delivery_address.name} onChange={(event) => setDeliveryField('name', event.target.value)} /></label>
              <label>Phone<input value={form.delivery_address.phone} onChange={(event) => setDeliveryField('phone', event.target.value)} /></label>
              <label>Email<input type="email" value={form.delivery_address.email} onChange={(event) => setDeliveryField('email', event.target.value)} /></label>
              <label>City<input value={form.delivery_address.city} onChange={(event) => setDeliveryField('city', event.target.value)} /></label>
              <label>Pincode<input inputMode="numeric" pattern="[0-9]{6}" maxLength="6" value={form.delivery_address.pincode} onChange={(event) => setDeliveryField('pincode', event.target.value.replace(/\D/g, '').slice(0, 6))} /></label>
            </div>
            <label>Full delivery address<textarea rows="3" value={form.delivery_address.address} onChange={(event) => setDeliveryField('address', event.target.value)} placeholder="House number, street, landmark, area" /></label>
          </div>

          <div className="profile-section-block">
            <div className="profile-section-heading">
              <Sparkles size={18} />
              <div>
                <h2>Style preferences</h2>
                <p>Used to reorder the browse rack when no manual filters are active.</p>
              </div>
            </div>
            <div className="style-pref-groups">
              {[
                ['categories', 'Categories', CATEGORIES],
                ['sizes', 'Sizes', SIZES],
                ['styles', 'Vibe', styleOptions]
              ].map(([key, label, options]) => (
                <div key={key} className="style-pref-group">
                  <span>{label}</span>
                  <div className="chip-selector">
                    {options.map((option) => (
                      <button
                        key={option}
                        type="button"
                        className={form.style_prefs?.[key]?.includes(option) ? 'selected' : ''}
                        onClick={() => toggleStylePref(key, option)}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="profile-save-bar">
            <span>Changes update your profile, storefront, and future handoff defaults.</span>
            <button className="primary-button" disabled={saveBusy}><Save size={16} /> {saveBusy ? 'Saving...' : 'Save profile'}</button>
          </div>
        </form>

        <div className="profile-section-block tryon-photo-library">
          <div className="profile-section-heading">
            <Camera size={18} />
            <div>
              <h2>Try-on photos</h2>
              <p>Reusable body photos stay private to your account and speed up try-on sessions.</p>
            </div>
            {photoLoadError && <button type="button" className="secondary-button small" onClick={loadPhotos}>Retry</button>}
          </div>
          <label className={photoBusy ? 'upload-line profile-upload-line busy' : 'upload-line profile-upload-line'}><Upload size={18} /> {photoBusy ? 'Uploading...' : 'Add saved photo'}<input type="file" accept="image/*" hidden onChange={upload} disabled={photoBusy} /></label>
          <div className="photo-grid">
            {photoLoadError && (
              <div className="empty-state action-empty compact-empty">
                <strong>Photo library unavailable</strong>
                <span>{photoLoadError}</span>
              </div>
            )}
            {!photoLoadError && photos.map((photo) => (
              <div key={photo.id} className="photo-tile">
                <img src={photo.signed_url || photo.url} alt={photo.label} onError={(event) => applyImageFallback(event, photo.label)} />
                <button type="button" aria-label={`Remove ${photo.label || 'try-on photo'}`} onClick={() => remove(photo.id)}><Trash2 size={15} /></button>
                <span>{photo.label || 'Try-on photo'}</span>
              </div>
            ))}
            {!photoLoadError && photos.length === 0 && (
              <div className="empty-state action-empty compact-empty">
                <strong>No try-on photos</strong>
                <span>Add a reusable body photo here so the try-on studio can start faster.</span>
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
};

export default Profile;
