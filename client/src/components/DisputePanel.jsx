import { AlertTriangle, FileText, RotateCcw, Scale, ShieldAlert, Upload, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';
import { fileToBase64, formatMoney } from '../utils/constants';
import { availableDisputeTypes, disputeTypeDetails } from '../utils/disputeEligibility';
import { applyImageFallback } from '../utils/imageFallback';

const disputeIcons = {
  condition_mismatch: ShieldAlert,
  rental_damage: FileText,
  swap_misrepresentation: Scale
};

const requestedOutcomes = [
  ['refund', 'Refund buyer'],
  ['partial_refund', 'Partial refund'],
  ['seller_release', 'Release to seller'],
  ['admin_review', 'Admin review']
];

const buildCaseDescription = ({ type, requested_outcome, handoff_condition, description }) => {
  const typeLabel = disputeTypeDetails.find((item) => item.value === type)?.label || type;
  const outcomeLabel = requestedOutcomes.find(([value]) => value === requested_outcome)?.[1] || requested_outcome;
  return [
    `Issue type: ${typeLabel}`,
    `Requested outcome: ${outcomeLabel}`,
    `Condition at handoff/return: ${handoff_condition}`,
    '',
    'User statement:',
    description.trim()
  ].join('\n');
};

const DisputePanel = ({ transaction, onClose, onCreated }) => {
  const { user } = useAuth();
  const [form, setForm] = useState({
    type: '',
    requested_outcome: 'admin_review',
    handoff_condition: '',
    description: ''
  });
  const [evidence, setEvidence] = useState([]);
  const [busy, setBusy] = useState(false);
  const typeOptions = availableDisputeTypes({ transaction, userId: user?.id })
    .map((item) => ({ ...item, icon: disputeIcons[item.value] || ShieldAlert }));

  useEffect(() => {
    setForm((current) => {
      if (typeOptions.some((item) => item.value === current.type)) return current;
      return { ...current, type: typeOptions[0]?.value || '' };
    });
  }, [transaction?.id, transaction?.type, transaction?.buyer_id, transaction?.seller_id, user?.id]);

  const upload = async (event) => {
    const files = Array.from(event.target.files || []).slice(0, 6 - evidence.length);
    if (!files.length) return;
    setBusy(true);
    try {
      const uploaded = [];
      for (const file of files) {
        const imageBase64 = await fileToBase64(file);
        const { data } = await api.post('/api/uploads/dispute-evidence', { imageBase64, mimeType: file.type });
        uploaded.push({ url: data.url, path: data.path, name: file.name });
      }
      setEvidence((current) => [...current, ...uploaded]);
      event.target.value = '';
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not upload evidence');
    } finally {
      setBusy(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!form.type) return toast.error('No dispute type is available for this transaction');
    if (!form.handoff_condition.trim()) return toast.error('Add the condition at handoff or return');
    if (form.description.trim().length < 30) return toast.error('Add a clear reason with at least 30 characters');
    if (evidence.length === 0) return toast.error('Upload at least one proof photo');
    setBusy(true);
    try {
      const { data } = await api.post('/api/dispute', {
        transaction_id: transaction.id,
        type: form.type,
        description: buildCaseDescription(form),
        evidence_photos: evidence.map((item) => item.path)
      });
      toast.success('Dispute filed');
      onCreated?.(data);
      onClose?.();
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not file dispute');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <form className="modal dispute-modal" onSubmit={submit}>
        <div className="modal-heading">
          <h2>File dispute</h2>
          <button type="button" className="icon-ghost" onClick={onClose}>Close</button>
        </div>
        <div className="dispute-layout">
          <aside className="dispute-case-card">
            <img src={transaction.listing?.images?.[0] || undefined} alt={transaction.listing?.title || 'Listing proof'} onError={(event) => applyImageFallback(event, transaction.listing?.title)} />
            <span>Transaction {transaction.id.slice(0, 8)}</span>
            <strong>{transaction.listing?.title || 'Order item'}</strong>
            <small>{formatMoney(transaction.amount)} - {transaction.status.replaceAll('_', ' ')}</small>
            {transaction.return_window_end && <small>Window closes {new Date(transaction.return_window_end).toLocaleString()}</small>}
          </aside>

          <section className="dispute-form">
            <div className="warning-line"><AlertTriangle size={18} /> File only with accurate evidence. False claims can reduce trust score.</div>

            <div className="dispute-options">
              {typeOptions.map(({ value, label, copy, icon: Icon }) => (
                <button key={value} type="button" className={`dispute-option ${form.type === value ? 'selected' : ''}`} onClick={() => setForm({ ...form, type: value })}>
                  <Icon size={18} />
                  <span>{label}</span>
                  <small>{copy}</small>
                </button>
              ))}
            </div>
            {typeOptions.length === 0 && <div className="warning-line">No dispute type is available for your role on this transaction.</div>}

            <label>Requested outcome
              <select value={form.requested_outcome} onChange={(event) => setForm({ ...form, requested_outcome: event.target.value })}>
                {requestedOutcomes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>

            <label>Condition at handoff or return
              <input value={form.handoff_condition} onChange={(event) => setForm({ ...form, handoff_condition: event.target.value })} placeholder="Example: visible sleeve tear, missing button, stained hem" />
            </label>

            <label>Reason and timeline
              <textarea rows="5" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Explain what was promised, what you received or returned, when it happened, and what proof you attached." />
            </label>

            <div className="evidence-upload-block">
              <label className="upload-line strong">
                <Upload size={18} /> Upload proof photos ({evidence.length}/6)
                <input type="file" accept="image/*" multiple hidden onChange={upload} />
              </label>
              <p className="muted">Add item condition, defect close-up, packaging, chat agreement, or handoff proof.</p>
            </div>

            {evidence.length > 0 && (
              <div className="evidence-preview-grid">
                {evidence.map((item) => (
                  <div key={item.path} className="evidence-tile">
                    <img src={item.url} alt={item.name || 'Evidence'} onError={(event) => applyImageFallback(event, item.name || 'Evidence')} />
                    <button type="button" onClick={() => setEvidence((current) => current.filter((proof) => proof.path !== item.path))}><X size={14} /></button>
                  </div>
                ))}
              </div>
            )}

            <div className="dispute-submit-row">
              <button className="secondary-button" type="button" onClick={onClose}>Cancel</button>
              <button className="danger-button" disabled={busy || typeOptions.length === 0} type="submit"><RotateCcw size={16} /> {busy ? 'Working...' : 'Submit dispute case'}</button>
            </div>
          </section>
        </div>
      </form>
    </div>
  );
};

export default DisputePanel;
