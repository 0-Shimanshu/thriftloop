import { Check, Clock3, CreditCard, MessageCircle, ReceiptText, Tag, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import PageState from '../components/PageState';
import { useRazorpay } from '../hooks/useRazorpay';
import api from '../lib/api';
import { formatMoney } from '../utils/constants';
import { applyImageFallback } from '../utils/imageFallback';

const offerAmount = (offer) => Number(offer.counter_amount || offer.amount);
const displayStatus = (offer) => offer.display_status || offer.status;

const offerTabs = [
  ['incoming', 'Incoming'],
  ['sent', 'Sent'],
  ['accepted', 'Accepted'],
  ['closed', 'Closed']
];

const statusCopy = {
  pending: 'Seller response needed',
  countered: 'Buyer response needed',
  accepted: 'Ready for checkout',
  declined: 'Declined',
  expired: 'Expired',
  cancelled: 'Cancelled'
};

const directionLabel = (role, status) => {
  if (role === 'seller' && status === 'pending') return 'Offer received';
  if (role === 'seller' && status === 'countered') return 'Counter sent';
  if (role === 'buyer' && status === 'countered') return 'Counter received';
  if (role === 'buyer') return 'Offer sent';
  return 'Offer';
};

const OfferCard = ({ offer, role, lane, counterValue, onCounterChange, onAccept, onDecline, onCounter, onCheckout, onMessage }) => {
  const listing = offer.listing || {};
  const status = displayStatus(offer);
  const isExpired = status === 'expired';
  const canSellerRespond = role === 'seller' && status === 'pending';
  const canBuyerRespond = role === 'buyer' && status === 'countered';
  const canCheckout = role === 'buyer' && status === 'accepted';
  const peer = role === 'seller' ? offer.buyer : offer.seller;
  const finalAmount = offerAmount(offer);
  const originalPrice = Number(listing.price || 0);
  const difference = originalPrice > 0 ? originalPrice - finalAmount : 0;

  return (
    <article className={`offer-row offer-card-v2 lane-${lane} ${isExpired ? 'expired' : ''}`.trim()}>
      <Link className="offer-media" to={`/listing/${offer.listing_id}`}>
        <img src={listing.images?.[0]} alt={listing.title || 'Offer listing'} onError={(event) => applyImageFallback(event, listing.title)} />
      </Link>
      <div className="offer-copy">
        <span>{directionLabel(role, status)} - {statusCopy[status] || status.replaceAll('_', ' ')}</span>
        <Link to={`/listing/${offer.listing_id}`}><strong>{listing.title || 'Listing'}</strong></Link>
        <p>{formatMoney(finalAmount)} {offer.counter_amount ? 'counter price' : 'offer price'}</p>
        <div className="offer-meta-row">
          <small><Tag size={13} /> Listed {formatMoney(originalPrice)}</small>
          <small><ReceiptText size={13} /> {difference > 0 ? `${formatMoney(difference)} below ask` : difference < 0 ? `${formatMoney(Math.abs(difference))} above ask` : 'Matches ask'}</small>
          {offer.expires_at && <small><Clock3 size={13} /> Until {new Date(offer.expires_at).toLocaleString()}</small>}
        </div>
        <div className="offer-peer-line">
          <img src={peer?.avatar_url} alt={peer?.name || 'Member'} onError={(event) => applyImageFallback(event, peer?.name || 'Member')} />
          <span>{role === 'seller' ? 'Buyer' : 'Seller'}: {peer?.name || 'Marketplace member'}</span>
        </div>
        {isExpired && <p className="mini-note">Closed automatically after the offer window ended.</p>}
        {role === 'seller' && status === 'countered' && <p className="mini-note">Counter sent. Waiting for buyer to accept or decline.</p>}
        {canSellerRespond && (
          <form className="inline-form" onSubmit={(event) => {
            event.preventDefault();
            onCounter(offer.id);
          }}>
            <input
              type="number"
              min="1"
              value={counterValue || ''}
              onChange={(event) => onCounterChange(offer.id, event.target.value)}
              placeholder="Counter amount"
            />
            <button className="secondary-button small">Counter</button>
          </form>
        )}
      </div>
      <div className="offer-actions">
        {(canSellerRespond || canBuyerRespond) && (
          <>
            <button className="primary-button small" onClick={() => onAccept(offer.id)}><Check size={15} /> Accept</button>
            <button className="danger-button small" onClick={() => onDecline(offer.id)}><X size={15} /> Decline</button>
          </>
        )}
        {canCheckout && (
          <button className="primary-button small" onClick={() => onCheckout(offer)}><CreditCard size={15} /> Checkout</button>
        )}
        <button className="secondary-button small" type="button" onClick={() => onMessage(offer, role)}><MessageCircle size={15} /> Chat</button>
      </div>
    </article>
  );
};

const OffersPage = () => {
  const navigate = useNavigate();
  const { payTransaction } = useRazorpay();
  const [buyerOffers, setBuyerOffers] = useState([]);
  const [sellerOffers, setSellerOffers] = useState([]);
  const [counterValues, setCounterValues] = useState({});
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activeTab, setActiveTab] = useState('incoming');

  const refresh = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [buyer, seller] = await Promise.all([
        api.get('/api/offers/me?role=buyer'),
        api.get('/api/offers/me?role=seller')
      ]);
      setBuyerOffers(buyer.data || []);
      setSellerOffers(seller.data || []);
    } catch (error) {
      const message = error.response?.data?.error?.message || 'Could not load offers right now.';
      setBuyerOffers([]);
      setSellerOffers([]);
      setLoadError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  const mutateOffer = async (id, action) => {
    setBusy(true);
    try {
      await api.put(`/api/offers/${id}/${action}`);
      toast.success(action === 'accept' ? 'Offer accepted' : 'Offer declined');
      await refresh();
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not update offer');
    } finally {
      setBusy(false);
    }
  };

  const counterOffer = async (id) => {
    const counter_amount = Number(counterValues[id]);
    if (!counter_amount || counter_amount <= 0) {
      toast.error('Enter a valid counter amount');
      return;
    }
    setBusy(true);
    try {
      await api.put(`/api/offers/${id}/counter`, { counter_amount });
      setCounterValues((values) => ({ ...values, [id]: '' }));
      toast.success('Counter offer sent');
      await refresh();
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not counter offer');
    } finally {
      setBusy(false);
    }
  };

  const checkout = async (offer) => {
    setBusy(true);
    try {
      const { data: txn } = await api.post('/api/transactions', {
        listing_id: offer.listing_id,
        type: 'buy',
        delivery_type: 'meetup',
        offer_id: offer.id
      });
      await payTransaction(txn.id, () => navigate(`/order/${txn.id}`));
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not start checkout');
    } finally {
      setBusy(false);
    }
  };

  const openOfferChat = async (offer, role) => {
    setBusy(true);
    try {
      const { data } = await api.post('/api/chat/conversations', {
        other_user_id: role === 'seller' ? offer.buyer_id : offer.seller_id,
        listing_id: offer.listing_id
      });
      navigate(`/chat/${data.id}`);
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not open chat');
    } finally {
      setBusy(false);
    }
  };

  const groupedOffers = useMemo(() => {
    const incoming = [
      ...sellerOffers
        .filter((offer) => displayStatus(offer) === 'pending')
        .map((offer) => ({ offer, role: 'seller' })),
      ...buyerOffers
        .filter((offer) => displayStatus(offer) === 'countered')
        .map((offer) => ({ offer, role: 'buyer' }))
    ];
    const sent = [
      ...buyerOffers
        .filter((offer) => displayStatus(offer) === 'pending')
        .map((offer) => ({ offer, role: 'buyer' })),
      ...sellerOffers
        .filter((offer) => displayStatus(offer) === 'countered')
        .map((offer) => ({ offer, role: 'seller' }))
    ];
    const accepted = [
      ...buyerOffers.map((offer) => ({ offer, role: 'buyer' })),
      ...sellerOffers.map((offer) => ({ offer, role: 'seller' }))
    ].filter(({ offer }) => displayStatus(offer) === 'accepted');
    const closed = [
      ...buyerOffers.map((offer) => ({ offer, role: 'buyer' })),
      ...sellerOffers.map((offer) => ({ offer, role: 'seller' }))
    ].filter(({ offer }) => ['declined', 'expired', 'cancelled'].includes(displayStatus(offer)));

    return { incoming, sent, accepted, closed };
  }, [buyerOffers, sellerOffers]);

  const activeItems = groupedOffers[activeTab] || [];

  const renderList = (items) => (
    items.length ? (
      <div className={busy ? 'stack busy' : 'stack'}>
        {items.map(({ offer, role }) => (
          <OfferCard
            key={`${role}-${offer.id}`}
            offer={offer}
            role={role}
            lane={activeTab}
            counterValue={counterValues[offer.id]}
            onCounterChange={(id, value) => setCounterValues((values) => ({ ...values, [id]: value }))}
            onAccept={(id) => mutateOffer(id, 'accept')}
            onDecline={(id) => mutateOffer(id, 'decline')}
            onCounter={counterOffer}
            onCheckout={checkout}
            onMessage={openOfferChat}
          />
        ))}
      </div>
    ) : (
      <PageState
        compact
        title={`No ${offerTabs.find(([value]) => value === activeTab)?.[1].toLowerCase()} offers`}
        copy={activeTab === 'incoming'
          ? 'Offers and seller counters that need your response will appear here.'
          : activeTab === 'sent'
            ? 'Offers and counters you sent will stay here while the other side responds.'
            : activeTab === 'accepted'
              ? 'Accepted offers will appear here so buyers can continue to checkout.'
              : 'Declined and expired negotiations stay here for reference.'}
        action={<Link className="secondary-button small" to={activeTab === 'incoming' ? '/dashboard' : '/'}>{activeTab === 'incoming' ? 'Open seller workspace' : 'Browse pieces'}</Link>}
      />
    )
  );

  return (
    <main className="offers-page">
      <section className="subpage-hero offers-hero">
        <div className="page-shell subpage-hero-grid">
          <div>
            <h1>Offers desk</h1>
            <p>Negotiate with a clear paper trail. Accepted offers move directly into checkout at the agreed price.</p>
          </div>
          <Link className="secondary-button inverse large" to="/">Browse pieces</Link>
        </div>
      </section>

      <section className="page-shell offers-workspace">
        <div className="offers-summary-grid">
          <article>
            <MessageCircle size={18} />
            <span>Incoming</span>
            <strong>{groupedOffers.incoming.length}</strong>
          </article>
          <article>
            <Tag size={18} />
            <span>Sent</span>
            <strong>{groupedOffers.sent.length}</strong>
          </article>
          <article className="good">
            <CreditCard size={18} />
            <span>Checkout ready</span>
            <strong>{groupedOffers.accepted.filter(({ role }) => role === 'buyer').length}</strong>
          </article>
          <article>
            <Clock3 size={18} />
            <span>Closed</span>
            <strong>{groupedOffers.closed.length}</strong>
          </article>
        </div>

        <div className="offer-tab-row">
          {offerTabs.map(([value, label]) => (
            <button key={value} type="button" className={activeTab === value ? 'selected' : ''} onClick={() => setActiveTab(value)}>
              {label}
              <span>{groupedOffers[value]?.length || 0}</span>
            </button>
          ))}
        </div>

        <div className="section-block panel-surface offer-inbox-panel">
          <div className="section-heading inline">
            <div>
              <h2>{offerTabs.find(([value]) => value === activeTab)?.[1]} offers</h2>
              <p>{activeTab === 'incoming'
                ? 'Respond to buyer offers and seller counters that came back to you.'
                : activeTab === 'sent'
                  ? 'Track offers and counters you sent while the other side decides.'
                  : activeTab === 'accepted'
                    ? 'Move accepted buyer-side offers into checkout at the agreed price.'
                    : 'Review negotiations that are no longer active.'}</p>
            </div>
            <span className="lane-count">{activeItems.length}</span>
          </div>
          {loading ? (
            <PageState compact loading title="Loading offers desk" copy="Checking incoming, sent, accepted, and closed negotiations." />
          ) : loadError ? (
            <PageState
              compact
              title="Offers desk unavailable"
              copy={loadError}
              action={<button className="secondary-button small" type="button" onClick={refresh}>Try again</button>}
            />
          ) : renderList(activeItems)}
        </div>
      </section>
    </main>
  );
};

export default OffersPage;
