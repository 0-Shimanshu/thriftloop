import { CreditCard, ExternalLink, Repeat2, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../lib/api';
import { useRazorpay } from '../hooks/useRazorpay';
import { formatMoney } from '../utils/constants';
import { applyImageFallback } from '../utils/imageFallback';

const SwapItemCard = ({ listing, ownerId, label }) => {
  const image = (
    <img
      src={listing?.images?.[0]}
      alt={listing?.title || `${label} item`}
      onError={(event) => applyImageFallback(event, listing?.title)}
    />
  );

  return (
    <div className="swap-item-card">
      {listing?.id ? (
        <Link className="swap-item-main" to={`/listing/${listing.id}`}>
          {image}
          <span>{label}</span>
          <strong>{listing?.title}</strong>
          <small>{formatMoney(listing?.price)}</small>
        </Link>
      ) : (
        <div className="swap-item-main">
          {image}
          <span>{label}</span>
          <strong>{listing?.title || 'Listing unavailable'}</strong>
          <small>{formatMoney(listing?.price)}</small>
        </div>
      )}
      <div className="swap-item-links">
        {listing?.id && <Link to={`/listing/${listing.id}`}>View item</Link>}
        {ownerId && <Link to={`/storefront/${ownerId}`}>View person</Link>}
      </div>
    </div>
  );
};

const SwapCard = ({ swap, currentUserId, onUpdate }) => {
  const { paySwap } = useRazorpay();
  const isA = swap.user_a === currentUserId;
  const mine = isA ? swap.listing_a : swap.listing_b;
  const theirs = isA ? swap.listing_b : swap.listing_a;
  const mineOwnerId = isA ? swap.user_a : swap.user_b;
  const theirsOwnerId = isA ? swap.user_b : swap.user_a;
  const myPayment = swap.payments?.find((item) => item.user_id === currentUserId);
  const hasPaid = myPayment?.status === 'paid';
  const listingAvailable = (listing) => listing?.status === 'active' && listing?.available_for?.includes('swap');
  const unavailable = !listingAvailable(mine) || !listingAvailable(theirs);
  const statusText = unavailable && ['pending', 'matched', 'payment_pending'].includes(swap.status)
    ? 'item unavailable'
    : swap.status.replace('_', ' ');

  const accept = async () => {
    await api.put(`/api/swap/${swap.id}/confirm`);
    toast.success('Swap accepted');
    onUpdate?.();
  };

  const pay = async () => {
    await paySwap(swap.id, onUpdate);
  };

  const cancel = async () => {
    await api.put(`/api/swap/${swap.id}/cancel`);
    toast.success('Swap cancelled');
    onUpdate?.();
  };

  return (
    <article className="swap-card">
      <div className="swap-card-head">
        <span className={`badge status-${unavailable ? 'unavailable' : swap.status}`}>{statusText}</span>
        <span>Value gap <strong>{formatMoney(swap.gap_payment)}</strong></span>
        {hasPaid && <span className="badge good">Your payment held</span>}
      </div>
      <div className="swap-pair">
        <SwapItemCard listing={mine} ownerId={mineOwnerId} label="You offer" />
        <div className="swap-exchange-icon" aria-hidden="true">
          <Repeat2 size={23} />
        </div>
        <SwapItemCard listing={theirs} ownerId={theirsOwnerId} label="They offer" />
      </div>
      <div className="swap-footer">
        <p>{unavailable
          ? 'One item is no longer active for swaps. This proposal cannot continue; cancel it and choose another active listing.'
          : swap.status === 'pending'
            ? 'Waiting for the receiver to accept before deposits are collected.'
            : 'Escrow and handoff steps will appear once both sides are ready.'}</p>
        <div className="action-row">
          {swap.status === 'pending' && !isA && <button className="primary-button small" disabled={unavailable} onClick={accept}>Accept</button>}
          {swap.status === 'payment_pending' && !hasPaid && <button className="primary-button small" disabled={unavailable} onClick={pay}><CreditCard size={15} /> Pay {formatMoney(myPayment?.amount_due)}</button>}
          {swap.transaction_id && <Link className="secondary-button small" to={`/order/${swap.transaction_id}`}><ExternalLink size={15} /> Open order</Link>}
          {['pending', 'payment_pending'].includes(swap.status) && <button className="secondary-button small" onClick={cancel}><X size={15} /> Cancel</button>}
        </div>
      </div>
    </article>
  );
};

export default SwapCard;
