import { ArrowDownLeft, ArrowUpRight, Landmark, LockKeyhole, ReceiptText, RefreshCcw, ShieldCheck, WalletCards } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PageState from '../components/PageState';
import api from '../lib/api';
import { formatMoney } from '../utils/constants';
import { applyImageFallback } from '../utils/imageFallback';

const metricCards = [
  ['buyer_held', 'Your held payments', LockKeyhole],
  ['seller_pending', 'Pending seller release', WalletCards],
  ['released_to_you', 'Released to you', ArrowDownLeft],
  ['refunded_to_you', 'Refunded to you', RefreshCcw],
  ['partial_release', 'Partial outcomes', ReceiptText]
];

const VaultPage = () => {
  const [vault, setVault] = useState(null);
  const [loadError, setLoadError] = useState('');

  const loadVault = () => {
    setLoadError('');
    api.get('/api/vault')
      .then(({ data }) => setVault(data))
      .catch(() => {
        setVault(null);
        setLoadError('Could not load your order and escrow ledger right now.');
      });
  };

  useEffect(loadVault, []);

  if (!vault) {
    return (
      <main className="page-shell state-shell">
        <PageState
          loading={!loadError}
          title={loadError ? 'Orders unavailable' : 'Loading orders'}
          copy={loadError || 'Building your escrow ledger across buys, rentals, swaps, refunds, and releases.'}
          action={loadError && <button className="secondary-button small" type="button" onClick={loadVault}>Try again</button>}
        />
      </main>
    );
  }

  const { summary = {}, ledger = [] } = vault;
  const activeLedger = ledger.filter((item) => item.is_open);
  const historyLedger = ledger.filter((item) => !item.is_open);
  const renderLedgerRow = (item) => (
    <Link key={item.id} to={`/order/${item.id}`} className="vault-row">
      <div className="vault-row-media">
        <img src={item.listing?.images?.[0] || undefined} alt={item.listing?.title || 'Transaction item'} onError={(event) => applyImageFallback(event, item.listing?.title)} />
      </div>
      <div>
        <span>{item.role === 'seller' ? 'Seller side' : 'Buyer side'} - {item.type}</span>
        <strong>{item.listing?.title || 'Transaction'}</strong>
        <small>{item.counterparty?.name ? `With ${item.counterparty.name}` : new Date(item.created_at).toLocaleDateString()}</small>
      </div>
      <div>
        <strong>{formatMoney(item.amount)}</strong>
        <small>{item.label}</small>
        {Number(item.refunded_amount || 0) > 0 && <small>Refund {formatMoney(item.refunded_amount)}{item.refund_status ? ` - ${item.refund_status}` : ''}</small>}
        {Number(item.released_amount || 0) > 0 && <small>Release {formatMoney(item.released_amount)}</small>}
      </div>
    </Link>
  );

  return (
    <main className="vault-page">
      <section className="vault-hero">
        <div className="page-shell vault-hero-grid">
          <div>
            <ReceiptText size={30} />
            <h1>Orders & escrow</h1>
            <p>Track buy, rental, and swap holds from payment through handoff, return window, release, refund, or dispute.</p>
          </div>
          <div className="vault-balance">
            <span>Active escrow tracked</span>
            <strong>{formatMoney(Number(summary.buyer_held || 0) + Number(summary.seller_pending || 0))}</strong>
            <small>{summary.active_count || 0} open transaction(s)</small>
          </div>
        </div>
      </section>

      <section className="page-shell vault-content">
        <div className="vault-metrics">
          {metricCards.map(([key, label, Icon]) => (
            <article key={key}>
              <Icon size={20} />
              <span>{label}</span>
              <strong>{formatMoney(summary[key] || 0)}</strong>
            </article>
          ))}
        </div>

        <div className="vault-action-strip">
          <Link to="/"><ShieldCheck size={18} /><span>Browse protected pieces</span></Link>
          <Link to="/offers"><ReceiptText size={18} /><span>Review offer checkouts</span></Link>
          <Link to="/create-listing"><WalletCards size={18} /><span>List an item</span></Link>
        </div>

        <section className="vault-flow">
          <div className="section-heading">
            <div>
              <h2>How release works</h2>
              <p>The app records payment verification, handoff or delivery confirmation, refunds, and the return/dispute window.</p>
            </div>
          </div>
          <div className="vault-steps">
            <span><Landmark size={18} /> Buyer pays</span>
            <span><LockKeyhole size={18} /> Funds held</span>
            <span><ShieldCheck size={18} /> Return window</span>
            <span><ArrowUpRight size={18} /> Release or refund</span>
          </div>
        </section>

        <section className="vault-ledger">
          <div className="section-heading">
            <div>
              <h2>Open orders</h2>
              <p>Orders that still have held funds, release steps, return windows, or handoff actions.</p>
            </div>
          </div>
          <div className="vault-list">
            {activeLedger.map(renderLedgerRow)}
            {activeLedger.length === 0 && (
              <PageState
                compact
                title="No active holds"
                copy={ledger.length ? 'Completed, refunded, and released orders are listed in the history below.' : 'Buy, rent, or swap a piece to see escrow holds, releases, refunds, and dispute history here.'}
                action={!ledger.length && <Link className="primary-button small" to="/">Start browsing</Link>}
              />
            )}
          </div>
        </section>

        {historyLedger.length > 0 && (
          <section className="vault-ledger vault-history">
            <div className="section-heading">
              <div>
                <h2>History</h2>
                <p>Completed releases, refunds, and partial outcomes remain available for audit context.</p>
              </div>
            </div>
            <div className="vault-list">
              {historyLedger.map(renderLedgerRow)}
            </div>
          </section>
        )}
      </section>
    </main>
  );
};

export default VaultPage;
