import { FileUp, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import api from '../lib/api';
import { fileToBase64, formatMoney } from '../utils/constants';
import { applyImageFallback } from '../utils/imageFallback';

const EvidenceGroup = ({ title, items = [] }) => (
  <section className="evidence-column">
    <h3>{title}</h3>
    {items.length ? (
      <div className="evidence-grid large">
        {items.slice(0, 6).map((url) => <img key={url} src={url} alt={title} onError={(event) => applyImageFallback(event, title)} />)}
      </div>
    ) : (
      <p className="muted">No proof added yet.</p>
    )}
  </section>
);

const DisputeCaseStatus = ({ dispute, onUpdated }) => {
  const [busy, setBusy] = useState(false);

  const uploadEvidence = async (event) => {
    const files = Array.from(event.target.files || []).slice(0, 6);
    if (!files.length) return;
    setBusy(true);
    try {
      const paths = [];
      for (const file of files) {
        const imageBase64 = await fileToBase64(file);
        const { data } = await api.post('/api/uploads/dispute-evidence', { imageBase64, mimeType: file.type });
        paths.push(data.path);
      }
      const { data } = await api.post(`/api/dispute/${dispute.id}/evidence`, { evidence_photos: paths });
      toast.success('Evidence added');
      onUpdated?.(data);
      event.target.value = '';
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not add evidence');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="dispute-case-panel">
      <div className="dispute-review-head">
        <div>
          <span className="badge warn">{dispute.status.replaceAll('_', ' ')}</span>
          <h2>Dispute case</h2>
          <p>{dispute.type.replaceAll('_', ' ')} - {formatMoney(dispute.transaction?.amount)}</p>
        </div>
        {dispute.status !== 'resolved' && (
          <label className="secondary-button small">
            <FileUp size={16} /> {busy ? 'Uploading...' : 'Add proof'}
            <input type="file" accept="image/*" multiple hidden disabled={busy} onChange={uploadEvidence} />
          </label>
        )}
      </div>

      <div className="case-description">
        <ShieldAlert size={18} />
        <pre>{dispute.description}</pre>
      </div>

      <div className="dispute-review-grid">
        <EvidenceGroup title="Listing proof" items={[dispute.listing_photo].filter(Boolean)} />
        <EvidenceGroup title="Filer proof" items={dispute.evidence_filer || []} />
        <EvidenceGroup title="Defense proof" items={dispute.evidence_defense || []} />
      </div>

      {dispute.status === 'resolved' && (
        <div className="resolution-summary">
          <strong>Decision: {dispute.admin_decision?.replaceAll('_', ' ')}</strong>
          <p>{dispute.admin_notes || 'No notes added.'}</p>
          {dispute.refund_amount && <span>Refund: {formatMoney(dispute.refund_amount)}</span>}
        </div>
      )}
    </section>
  );
};

export default DisputeCaseStatus;
