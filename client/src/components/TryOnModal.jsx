import { Download, Shirt, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../lib/api';
import { fileToBase64 } from '../utils/constants';
import { applyImageFallback } from '../utils/imageFallback';
import { tryOnBadges, tryOnErrorMessage, tryOnToastMessage } from '../utils/tryonStatus';

const TryOnModal = ({ listing, onClose }) => {
  const [photos, setPhotos] = useState([]);
  const [selected, setSelected] = useState(null);
  const [uploadBase64, setUploadBase64] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/api/user-photos').then(({ data }) => setPhotos(data || [])).catch(() => setPhotos([]));
  }, []);

  const pickFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const base64 = await fileToBase64(file);
    setUploadBase64(base64);
    setSelected({ type: 'upload', url: URL.createObjectURL(file) });
    setResult(null);
  };

  const run = async () => {
    if (!selected) return toast.error('Choose a photo first');
    setBusy(true);
    try {
      const { data } = await api.post('/api/tryon', {
        listing_id: listing.id,
        user_photo_path: selected.type === 'saved' ? selected.storage_path : undefined,
        user_photo_base64: selected.type === 'upload' ? uploadBase64 : undefined
      });
      setResult(data);
      toast.success(tryOnToastMessage(data));
    } catch (error) {
      toast.error(tryOnErrorMessage(error, selected));
      if (selected?.type === 'saved' && error.response?.status === 400) {
        setSelected(null);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal tryon-modal" aria-busy={busy}>
        <div className="modal-heading">
          <h2>Virtual try-on</h2>
          <button className="icon-ghost" type="button" onClick={onClose}>Close</button>
        </div>
        <div className="tryon-grid">
          <div>
            <span>Item</span>
            <img src={listing.images?.[0] || undefined} alt={listing.title} onError={(event) => applyImageFallback(event, listing.title)} />
          </div>
          <div>
            <span>Your photo</span>
            {selected ? <img src={selected.url || selected.signed_url} alt="Selected user" onError={(event) => applyImageFallback(event, 'Selected user photo')} /> : <div className="empty-photo"><Shirt size={34} /></div>}
          </div>
          <div>
            <span>Result</span>
            {result?.result_url ? <img src={result.result_url} alt="Try-on result" onError={(event) => applyImageFallback(event, 'Try-on result')} /> : <div className="empty-photo">{busy ? 'Generating fit...' : 'Pending'}</div>}
          </div>
        </div>
        {result?.result_url && (
          <div className="chip-row center">
            {tryOnBadges(result).map((badge) => (
              <span key={badge.label} className={`badge ${badge.tone}`.trim()}>{badge.label}</span>
            ))}
          </div>
        )}
        <div className="photo-strip">
          {photos.map((photo) => (
            <button key={photo.id} type="button" className={selected?.id === photo.id ? 'selected' : ''} onClick={() => {
              setSelected({ ...photo, type: 'saved', url: photo.signed_url });
              setResult(null);
            }}>
              <img src={photo.signed_url} alt={photo.label} onError={(event) => applyImageFallback(event, photo.label)} />
            </button>
          ))}
          <label className="upload-tile">
            <Upload size={18} /> Upload
            <input type="file" accept="image/*" onChange={pickFile} hidden />
          </label>
        </div>
        <div className="action-row">
          <button className="primary-button" type="button" disabled={busy || !selected} onClick={run}>{busy ? 'Generating fit...' : 'Try this on'}</button>
          {result?.result_url && <a className="secondary-button" href={result.result_url} download><Download size={16} /> Download</a>}
        </div>
      </div>
    </div>
  );
};

export default TryOnModal;
