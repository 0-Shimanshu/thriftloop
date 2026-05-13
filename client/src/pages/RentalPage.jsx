import { CalendarDays, RefreshCcw, ShieldCheck, Store } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate, useParams } from 'react-router-dom';
import PageState from '../components/PageState';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';
import { formatMoney } from '../utils/constants';
import { applyImageFallback } from '../utils/imageFallback';
import { addDaysIso, dateOnlyIso, rentalPriceSummary } from '../utils/rentalDates';

const RentalPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const today = dateOnlyIso();
  const tomorrow = addDaysIso(today, 1);
  const [listing, setListing] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [dates, setDates] = useState({
    start_date: tomorrow,
    end_date: addDaysIso(tomorrow, 2)
  });
  const [busy, setBusy] = useState(false);

  const loadListing = () => {
    setListing(null);
    setLoadError('');
    return api.get(`/api/listings/${id}`)
      .then(({ data }) => setListing(data))
      .catch(() => setLoadError('This rental listing could not be loaded.'));
  };

  useEffect(() => {
    loadListing();
  }, [id]);

  const priceSummary = rentalPriceSummary({
    startDate: dates.start_date,
    endDate: dates.end_date,
    pricePerDay: listing?.rental_price_per_day,
    deposit: listing?.rental_deposit
  });

  const book = async () => {
    if (listing?.seller_id === user?.id) {
      toast.error('You cannot rent your own listing');
      return;
    }
    if (priceSummary.error) {
      toast.error(priceSummary.error);
      return;
    }
    setBusy(true);
    try {
      const { data } = await api.post('/api/rental', { listing_id: id, ...dates });
      toast.success('Rental request sent to seller');
      navigate(`/order/${data.transaction.id}`);
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not request rental');
    } finally {
      setBusy(false);
    }
  };

  if (!listing) {
    return (
      <main className="page-shell state-shell">
        <PageState
          loading={!loadError}
          title={loadError ? 'Rental unavailable' : 'Loading rental'}
          copy={loadError || 'Preparing rental price, deposit, and booking dates.'}
          action={loadError && (
            <div className="state-action-row">
              <button className="secondary-button small" type="button" onClick={loadListing}>Try again</button>
              <Link className="primary-button small" to="/">Back to marketplace</Link>
            </div>
          )}
        />
      </main>
    );
  }
  const isOwner = listing.seller_id === user?.id;

  return (
    <main className="rental-page page-shell rental-detail-page">
      <section className="rental-item-panel">
        <Link className="text-link" to={`/listing/${listing.id}`}>Back to listing</Link>
        <div className="rental-photo-frame">
          <img src={listing.images?.[0]} alt={listing.title} onError={(event) => applyImageFallback(event, listing.title)} />
        </div>
        <div className="rental-item-copy">
          <span>Rental booking</span>
          <h1>{listing.title}</h1>
          <p>{listing.description}</p>
        </div>
        <div className="rental-proof-row">
          <span><ShieldCheck size={16} /> Deposit tracked</span>
          <span><RefreshCcw size={16} /> Return proof required</span>
          <span><CalendarDays size={16} /> Date-based price</span>
        </div>
      </section>

      <aside className="rental-booking-panel">
        {isOwner ? (
          <div className="owner-rental-notice">
            <Store size={22} />
            <strong>This is your rental listing</strong>
            <p>Renters will see date selection, deposit, and checkout here. Use seller tools to manage bookings and returns.</p>
            <Link className="primary-button full" to="/dashboard">Open seller dashboard</Link>
            <Link className="secondary-button full" to="/orders">View orders</Link>
          </div>
        ) : (
          <>
            <div className="booking-price-head">
              <span>Daily rental</span>
              <strong>{formatMoney(listing.rental_price_per_day)}</strong>
              <small>Refundable deposit {formatMoney(listing.rental_deposit)}</small>
            </div>
            <div className="form-grid single">
              <label>Start date
                <input type="date" min={today} value={dates.start_date} onChange={(event) => setDates({ ...dates, start_date: event.target.value })} />
              </label>
              <label>End date
                <input type="date" min={addDaysIso(dates.start_date || today, 1)} value={dates.end_date} onChange={(event) => setDates({ ...dates, end_date: event.target.value })} />
              </label>
            </div>
            <div className="price-breakdown elevated">
              <span>{priceSummary.days || 0} day rental <strong>{formatMoney(priceSummary.rent)}</strong></span>
              <span>Refundable deposit <strong>{formatMoney(listing.rental_deposit)}</strong></span>
              <span>Total held <strong>{formatMoney(priceSummary.total)}</strong></span>
            </div>
            <div className="rental-policy-note">
              The seller approves availability first. You only pay rent and deposit after approval.
            </div>
            {priceSummary.error && <div className="warning-line">{priceSummary.error}</div>}
            <button className="primary-button full" disabled={busy || Boolean(priceSummary.error)} onClick={book}>{busy ? 'Sending request...' : 'Request rental'}</button>
          </>
        )}
      </aside>
    </main>
  );
};

export default RentalPage;
