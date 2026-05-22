import { QRCodeSVG } from 'qrcode.react';
import { Calendar, ClipboardCheck, CreditCard, ImagePlus, MapPin, PackageCheck, ReceiptText, RefreshCcw, ShieldCheck, Truck, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useParams } from 'react-router-dom';
import DisputeCaseStatus from '../components/DisputeCaseStatus';
import DisputePanel from '../components/DisputePanel';
import EscrowProgressBar from '../components/EscrowProgressBar';
import EscrowStatus from '../components/EscrowStatus';
import MeetupTimer from '../components/MeetupTimer';
import PageState from '../components/PageState';
import QRScanner from '../components/QRScanner';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useRazorpay } from '../hooks/useRazorpay';
import api from '../lib/api';
import { formatMoney } from '../utils/constants';
import { emptyDeliveryAddress, hasDeliveryAddress, mergeDeliveryAddress } from '../utils/deliveryAddress';
import { applyImageFallback } from '../utils/imageFallback';
import { buildMeetupPayload, defaultMeetupForm, meetupScheduleError } from '../utils/meetupSchedule';
import { canProcessRentalReturn, canSubmitRentalReturn, rentalReturnStatusMessage } from '../utils/rentalReturnPolicy';

const fileToBase64 = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = reject;
  reader.readAsDataURL(file);
});

const OrderTracking = () => {
  const { id } = useParams();
  const { user, profile } = useAuth();
  const { payTransaction, payRental } = useRazorpay();
  const [txn, setTxn] = useState(null);
  const [meetup, setMeetup] = useState(null);
  const [rental, setRental] = useState(null);
  const [tracking, setTracking] = useState(null);
  const [shippingQuote, setShippingQuote] = useState(null);
  const [selectedCourierId, setSelectedCourierId] = useState('');
  const [deliveryForm, setDeliveryForm] = useState(emptyDeliveryAddress);
  const [meetupForm, setMeetupForm] = useState(defaultMeetupForm);
  const [deliveryBusy, setDeliveryBusy] = useState(false);
  const [rentalBusy, setRentalBusy] = useState(false);
  const [returnProof, setReturnProof] = useState([]);
  const [returnDecision, setReturnDecision] = useState({ return_status: 'returned_ok', damage_deducted: '' });
  const [scanner, setScanner] = useState(false);
  const [dispute, setDispute] = useState(false);
  const [activeDispute, setActiveDispute] = useState(null);
  const [loadError, setLoadError] = useState('');

  const refresh = async () => {
    try {
      const { data } = await api.get(`/api/transactions/${id}`);
      setTxn(data);
      setLoadError('');
      if (data.delivery_type === 'meetup') {
        api.get(`/api/meetup/${id}`).then(({ data: meetupData }) => setMeetup(meetupData)).catch(() => setMeetup(null));
      } else {
        setMeetup(null);
      }
      if (data.type === 'rental') {
        api.get(`/api/rental/transaction/${id}`).then(({ data: rentalData }) => setRental(rentalData)).catch(() => setRental(null));
      } else {
        setRental(null);
      }
      if (hasDeliveryAddress(data.delivery_address)) {
        setDeliveryForm((current) => (hasDeliveryAddress(current) ? current : mergeDeliveryAddress(data.delivery_address)));
      } else if (hasDeliveryAddress(profile?.delivery_address)) {
        setDeliveryForm((current) => (hasDeliveryAddress(current) ? current : mergeDeliveryAddress(profile.delivery_address)));
      }
      if (data.delivery_awb) {
        api.get(`/api/delivery/track/${data.delivery_awb}`).then(({ data: trackData }) => setTracking(trackData)).catch(() => setTracking(null));
      } else {
        setTracking(null);
      }
      if (data.delivery_type !== 'delivery' || data.delivery_awb) {
        setShippingQuote(null);
        setSelectedCourierId('');
      }
      const openDispute = data.disputes?.find((item) => item.status !== 'resolved') || data.disputes?.[0];
      if (openDispute?.id) {
        api.get(`/api/dispute/${openDispute.id}`).then(({ data: disputeData }) => setActiveDispute(disputeData)).catch(() => setActiveDispute(null));
      } else {
        setActiveDispute(null);
      }
    } catch (error) {
      setLoadError(error.response?.data?.error?.message || 'Could not load this order.');
    }
  };

  useEffect(() => {
    setDeliveryForm(emptyDeliveryAddress);
    setMeetupForm(defaultMeetupForm());
    setTracking(null);
    refresh();
    const timer = setInterval(refresh, 15000);
    return () => clearInterval(timer);
  }, [id, profile?.id]);

  const selectDeliveryType = async (delivery_type) => {
    setDeliveryBusy(true);
    try {
      await api.put(`/api/transactions/${txn.id}/delivery-type`, { delivery_type });
      toast.success(delivery_type === 'delivery' ? 'Delivery selected' : 'Meetup selected');
      refresh();
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not update fulfillment');
    } finally {
      setDeliveryBusy(false);
    }
  };

  const saveDeliveryAddress = async (event) => {
    event.preventDefault();
    setDeliveryBusy(true);
    try {
      await api.put(`/api/transactions/${txn.id}/delivery-address`, { delivery_address: deliveryForm });
      toast.success('Delivery address saved');
      refresh();
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not save address');
    } finally {
      setDeliveryBusy(false);
    }
  };

  const createShipment = async () => {
    setDeliveryBusy(true);
    try {
      await api.post('/api/delivery/create', {
        transaction_id: txn.id,
        package_details: selectedCourierId ? { courier_id: Number(selectedCourierId) } : {}
      });
      toast.success('Shipment created');
      refresh();
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not create shipment');
    } finally {
      setDeliveryBusy(false);
    }
  };

  const previewShippingRates = async () => {
    setDeliveryBusy(true);
    try {
      const { data } = await api.get(`/api/delivery/rates/${txn.id}`);
      setShippingQuote(data);
      setSelectedCourierId((current) => current || String(data.couriers?.[0]?.courier_id || ''));
      toast.success('Courier options ready');
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not load courier options');
    } finally {
      setDeliveryBusy(false);
    }
  };

  const reloadTracking = async () => {
    if (!txn?.delivery_awb) return;
    setDeliveryBusy(true);
    try {
      const { data } = await api.get(`/api/delivery/track/${txn.delivery_awb}`);
      setTracking(data);
      toast.success('Tracking refreshed');
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not load tracking');
    } finally {
      setDeliveryBusy(false);
    }
  };

  const confirmDelivery = async () => {
    setDeliveryBusy(true);
    try {
      await api.put(`/api/transactions/${txn.id}/confirm-delivery`);
      toast.success('Delivery confirmed');
      refresh();
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not confirm delivery');
    } finally {
      setDeliveryBusy(false);
    }
  };

  const payPendingOrder = async () => {
    setDeliveryBusy(true);
    try {
      await payTransaction(txn.id, refresh);
    } catch (error) {
      toast.error(error.response?.data?.error?.message || error.message || 'Could not start payment');
    } finally {
      setDeliveryBusy(false);
    }
  };

  const cancelOrder = async () => {
    const unpaid = ['pending', 'payment_created'].includes(txn.status);
    const message = unpaid
      ? 'Cancel this unpaid checkout and release the listing?'
      : 'Cancel this order and refund escrow?';
    if (!window.confirm(message)) return;
    setDeliveryBusy(true);
    try {
      await api.put(`/api/transactions/${txn.id}/cancel`);
      toast.success(unpaid ? 'Checkout cancelled' : 'Order cancelled');
      refresh();
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not cancel order');
    } finally {
      setDeliveryBusy(false);
    }
  };

  const scheduleMeetup = async (event) => {
    event.preventDefault();
    const error = meetupScheduleError(meetupForm);
    if (error) return toast.error(error);
    setDeliveryBusy(true);
    try {
      await api.post('/api/meetup', { transaction_id: txn.id, ...buildMeetupPayload(meetupForm) });
      toast.success('Meetup scheduled');
      refresh();
    } catch (requestError) {
      toast.error(requestError.response?.data?.error?.message || 'Could not schedule meetup');
    } finally {
      setDeliveryBusy(false);
    }
  };

  const confirmQr = async (qr_hash) => {
    await api.post('/api/meetup/confirm', { transaction_id: txn.id, qr_hash });
    toast.success('Meetup confirmed');
    refresh();
  };

  const noShow = async () => {
    await api.post('/api/meetup/noshow', { transaction_id: txn.id });
    toast.success('No-show filed');
    refresh();
  };

  const uploadReturnPhotos = async (event) => {
    const files = Array.from(event.target.files || []).slice(0, 6 - returnProof.length);
    if (!files.length) return;
    setRentalBusy(true);
    try {
      const uploaded = [];
      for (const file of files) {
        const imageBase64 = await fileToBase64(file);
        const { data } = await api.post('/api/uploads/rental-return', { imageBase64, mimeType: file.type });
        uploaded.push({ url: data.url, path: data.path, name: file.name });
      }
      setReturnProof((current) => [...current, ...uploaded]);
      event.target.value = '';
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not upload return photos');
    } finally {
      setRentalBusy(false);
    }
  };

  const submitRentalReturn = async () => {
    if (!rental) return;
    if (returnProof.length === 0) return toast.error('Upload at least one return photo');
    setRentalBusy(true);
    try {
      await api.put(`/api/rental/${rental.id}/return`, { return_photos: returnProof.map((item) => item.path) });
      setReturnProof([]);
      toast.success('Return photos submitted');
      refresh();
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not submit return');
    } finally {
      setRentalBusy(false);
    }
  };

  const processRentalReturn = async (event) => {
    event.preventDefault();
    if (!rental) return;
    setRentalBusy(true);
    try {
      await api.put(`/api/rental/${rental.id}/admin-process`, {
        return_status: returnDecision.return_status,
        damage_deducted: returnDecision.return_status === 'returned_ok' ? 0 : Number(returnDecision.damage_deducted || 0)
      });
      toast.success('Rental return processed');
      refresh();
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not process return');
    } finally {
      setRentalBusy(false);
    }
  };

  const approveRentalRequest = async () => {
    if (!rental) return;
    setRentalBusy(true);
    try {
      await api.put(`/api/rental/${rental.id}/approve`);
      toast.success('Rental approved');
      refresh();
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not approve rental');
    } finally {
      setRentalBusy(false);
    }
  };

  const declineRentalRequest = async () => {
    if (!rental) return;
    setRentalBusy(true);
    try {
      await api.put(`/api/rental/${rental.id}/decline`);
      toast.success('Rental declined');
      refresh();
    } catch (error) {
      toast.error(error.response?.data?.error?.message || 'Could not decline rental');
    } finally {
      setRentalBusy(false);
    }
  };

  const payApprovedRental = async () => {
    if (!rental) return;
    setRentalBusy(true);
    try {
      await payRental(rental.id, refresh);
    } catch (error) {
      toast.error(error.response?.data?.error?.message || error.message || 'Could not start rental payment');
    } finally {
      setRentalBusy(false);
    }
  };

  if (!txn && loadError) {
    return (
      <main className="page-shell state-shell">
        <PageState
          title="Order unavailable"
          copy={loadError}
          action={<button type="button" className="secondary-button" onClick={refresh}>Retry</button>}
        />
      </main>
    );
  }
  if (!txn) return <main className="page-shell state-shell"><PageState loading title="Loading order" copy="Checking escrow, delivery, return window, and dispute state." /></main>;
  const isSeller = txn.seller_id === user?.id;
  const isBuyer = txn.buyer_id === user?.id;
  const isAdmin = profile?.role === 'admin';
  const rentalWithTransaction = rental ? { ...rental, transaction: txn } : null;
  const canSubmitReturn = rentalWithTransaction && isBuyer && canSubmitRentalReturn(rentalWithTransaction);
  const canProcessRental = canProcessRentalReturn({ rental, isAdmin, isOwner: isSeller });
  const rentalPanelTitle = rental && (canSubmitReturn || ['returned', 'completed', 'disputed'].includes(rental.status))
    ? 'Rental return'
    : 'Rental handoff';
  const deliveryAddress = txn.delivery_address || {};
  const addressReady = hasDeliveryAddress(deliveryAddress);
  const meetupFormError = meetupScheduleError(meetupForm);
  const rentalStateMessage = rentalReturnStatusMessage(rentalWithTransaction);
  const roleLabel = isSeller ? 'Seller side' : isBuyer ? 'Buyer side' : isAdmin ? 'Admin review' : 'Order view';
  const sellerCanCancelBeforeFulfillment = (
    isSeller
    && txn.status === 'escrow_held'
    && !txn.delivery_awb
    && (!meetup || ['scheduled', 'active'].includes(meetup.status))
  );
  const canCancelOrder = (
    ['pending', 'payment_created'].includes(txn.status)
    && (isBuyer || isSeller || isAdmin)
  ) || (txn.status === 'escrow_held' && (isBuyer || isAdmin || sellerCanCancelBeforeFulfillment));
  const fulfillmentLabel = txn.delivery_type === 'delivery'
    ? txn.delivery_awb
      ? `AWB ${txn.delivery_awb}`
      : addressReady
        ? 'Address ready'
        : 'Address needed'
    : txn.delivery_type === 'meetup'
      ? meetup
        ? meetup.status.replaceAll('_', ' ')
        : 'Schedule needed'
      : 'Choose method';
  const nextStep = (() => {
    if (activeDispute) return 'Dispute under review';
    if (txn.type === 'rental' && rental?.status === 'requested') return isSeller ? 'Approve rental request' : 'Waiting for seller approval';
    if (txn.type === 'rental' && rental?.status === 'approved') return isBuyer ? 'Pay rent and deposit' : 'Waiting for renter payment';
    if (txn.type === 'rental' && rental?.status === 'declined') return 'Rental declined';
    if (txn.status === 'pending') return 'Payment is pending';
    if (txn.status === 'escrow_held' && isSeller && txn.delivery_type === 'meetup' && !meetup) return 'Schedule meetup';
    if (txn.status === 'escrow_held' && txn.delivery_type === 'delivery' && !addressReady) return isBuyer ? 'Add delivery address' : 'Waiting for buyer address';
    if (txn.status === 'escrow_held' && txn.delivery_type === 'delivery' && addressReady && !txn.delivery_awb) return isSeller ? 'Create shipment' : 'Waiting for shipment';
    if (txn.status === 'in_transit' && isBuyer) return 'Confirm receipt after delivery';
    if (rentalWithTransaction && canSubmitReturn) return 'Upload return proof';
    if (txn.status === 'return_window_open') return 'Return window open';
    return 'Order is on track';
  })();

  return (
    <main className="page-shell order-layout order-tracking-page">
      <section className="order-cockpit">
        <section className="order-overview-shell">
          <div className="order-card order-hero-card">
            <img src={txn.listing?.images?.[0]} alt={txn.listing?.title || 'Order item'} onError={(event) => applyImageFallback(event, txn.listing?.title)} />
            <div className="order-hero-copy">
              <span className="order-kicker">Transaction {txn.id.slice(0, 8)}</span>
              <h1>{txn.listing?.title}</h1>
              <p>{formatMoney(txn.amount)} - {txn.type}</p>
              <div className="order-hero-chips" aria-label="Order quick facts">
                <span>{roleLabel}</span>
                <span>{fulfillmentLabel}</span>
                <span>{txn.escrow_status?.replaceAll('_', ' ') || 'pending'}</span>
              </div>
            </div>
            <div className="order-hero-state">
              <StatusBadge status={txn.status} />
              <small>{nextStep}</small>
            </div>
          </div>
          <aside className="order-escrow-panel">
            <div className="order-panel-heading">
              <span>Secure handoff</span>
              <strong>Escrow checkpoint</strong>
            </div>
            <EscrowProgressBar status={txn.status} />
            <EscrowStatus status={txn.escrow_status} amount={txn.amount} />
            <Link className="secondary-button order-ledger-link" to="/orders">Open orders ledger</Link>
          </aside>
        </section>

        <section className="order-command-strip">
          <article>
            <ShieldCheck size={18} />
            <span>Your role</span>
            <strong>{roleLabel}</strong>
          </article>
          <article>
            <Truck size={18} />
            <span>Fulfillment</span>
            <strong>{fulfillmentLabel}</strong>
          </article>
          <article>
            <ReceiptText size={18} />
            <span>Escrow</span>
            <strong>{txn.escrow_status?.replaceAll('_', ' ') || 'Pending'}</strong>
          </article>
          <article className="highlight">
            <ClipboardCheck size={18} />
            <span>Next step</span>
            <strong>{nextStep}</strong>
          </article>
        </section>
      </section>

      <div className="order-section-stack">
      {isBuyer && txn.type !== 'rental' && ['pending', 'payment_created'].includes(txn.status) && (
        <section className="payment-resume-panel">
          <CreditCard size={20} />
          <div>
            <strong>Complete secure payment</strong>
            <p>This listing is reserved for your checkout. Pay now to move funds into escrow and notify the seller.</p>
          </div>
          <div className="action-row">
            <button className="primary-button" type="button" disabled={deliveryBusy} onClick={payPendingOrder}>
              <CreditCard size={16} /> Pay now
            </button>
            <button className="secondary-button" type="button" disabled={deliveryBusy} onClick={cancelOrder}>
              <XCircle size={16} /> Cancel checkout
            </button>
          </div>
        </section>
      )}

      {!isBuyer && canCancelOrder && (
        <section className="payment-resume-panel muted">
          <XCircle size={20} />
          <div>
            <strong>{['pending', 'payment_created'].includes(txn.status) ? 'Unpaid reservation' : 'Cancel order'}</strong>
            <p>{['pending', 'payment_created'].includes(txn.status)
              ? 'No payment has been captured yet. Cancelling releases the listing back to the rack.'
              : 'This will cancel the order and trigger the refund path.'}</p>
          </div>
          <button className="secondary-button" type="button" disabled={deliveryBusy} onClick={cancelOrder}>
            <XCircle size={16} /> {['pending', 'payment_created'].includes(txn.status) ? 'Cancel reservation' : 'Cancel order'}
          </button>
        </section>
      )}

      {isSeller && txn.status === 'escrow_held' && (
        <section className="fulfillment-panel">
          <div className="section-heading inline">
            <h2>Fulfillment</h2>
            <span className="badge">{txn.delivery_type}</span>
          </div>
          <div className="delivery-choice-row">
            <button type="button" className={txn.delivery_type === 'meetup' ? 'selected' : ''} disabled={deliveryBusy || Boolean(txn.delivery_awb)} onClick={() => selectDeliveryType('meetup')}>
              <MapPin size={16} /> Meetup
            </button>
            <button type="button" className={txn.delivery_type === 'delivery' ? 'selected' : ''} disabled={deliveryBusy} onClick={() => selectDeliveryType('delivery')}>
              <Truck size={16} /> Delivery
            </button>
          </div>
          {txn.delivery_type === 'meetup' && !meetup && (
            <form className="meetup-schedule-form" onSubmit={scheduleMeetup}>
              <div className="form-grid">
                <label>Meetup time
                  <input
                    type="datetime-local"
                    value={meetupForm.scheduled_time}
                    onChange={(event) => setMeetupForm((current) => ({ ...current, scheduled_time: event.target.value }))}
                    required
                  />
                </label>
                <label>Public location
                  <input
                    value={meetupForm.location_note}
                    onChange={(event) => setMeetupForm((current) => ({ ...current, location_note: event.target.value }))}
                    placeholder="Campus gate, cafe entrance, metro exit"
                    required
                  />
                </label>
              </div>
              {meetupFormError && <div className="warning-line">{meetupFormError}</div>}
              <button className="primary-button" disabled={deliveryBusy || Boolean(meetupFormError)}>Schedule meetup</button>
            </form>
          )}
          {txn.delivery_type === 'delivery' && !txn.delivery_awb && (
            <div className="inline-status">
              <PackageCheck size={17} />
              <span>{addressReady ? 'Buyer address is ready. Create the shipment when packed.' : 'Waiting for buyer delivery address.'}</span>
              {addressReady && <button className="secondary-button small" disabled={deliveryBusy} onClick={previewShippingRates}>Preview couriers</button>}
              {addressReady && <button className="primary-button small" disabled={deliveryBusy} onClick={createShipment}>Create shipment</button>}
            </div>
          )}
        </section>
      )}

      {txn.delivery_type === 'delivery' && (
        <section className="delivery-panel">
          <div className="section-heading inline">
            <h2>Delivery</h2>
            <span className="badge">{txn.delivery_status || 'details needed'}</span>
          </div>

          {addressReady ? (
            <div className="address-summary">
              <strong>{deliveryAddress.name}</strong>
              <span>{deliveryAddress.phone}{deliveryAddress.email ? ` - ${deliveryAddress.email}` : ''}</span>
              <p>{deliveryAddress.address}, {deliveryAddress.city} - {deliveryAddress.pincode}</p>
            </div>
          ) : (
            <div className="address-empty-state">
              <PackageCheck size={18} />
              <div>
                <strong>No delivery address saved yet</strong>
                <span>The buyer address is needed before a shipment can be created.</span>
              </div>
            </div>
          )}

          {isBuyer && txn.status === 'escrow_held' && !txn.delivery_awb && (
            <form className="delivery-form" onSubmit={saveDeliveryAddress}>
              <div className="form-grid">
                <label>Name<input value={deliveryForm.name} onChange={(event) => setDeliveryForm({ ...deliveryForm, name: event.target.value })} required /></label>
                <label>Phone<input value={deliveryForm.phone} onChange={(event) => setDeliveryForm({ ...deliveryForm, phone: event.target.value })} required /></label>
                <label>Email<input type="email" value={deliveryForm.email} onChange={(event) => setDeliveryForm({ ...deliveryForm, email: event.target.value })} /></label>
                <label>City<input value={deliveryForm.city} onChange={(event) => setDeliveryForm({ ...deliveryForm, city: event.target.value })} required /></label>
                <label>Pincode<input inputMode="numeric" pattern="[0-9]{6}" maxLength="6" value={deliveryForm.pincode} onChange={(event) => setDeliveryForm({ ...deliveryForm, pincode: event.target.value.replace(/\D/g, '').slice(0, 6) })} required /></label>
              </div>
              <label>Full address<textarea rows="3" value={deliveryForm.address} onChange={(event) => setDeliveryForm({ ...deliveryForm, address: event.target.value })} required /></label>
              {hasDeliveryAddress(profile?.delivery_address) && <span className="badge good">Using saved profile address</span>}
              <button className="primary-button" disabled={deliveryBusy}>Save delivery address</button>
            </form>
          )}

          {isSeller && txn.status === 'escrow_held' && addressReady && !txn.delivery_awb && shippingQuote && (
            <div className="courier-preview">
              <div className="section-heading inline">
                <h3>Courier options</h3>
              </div>
              <div className="courier-grid">
                {(shippingQuote.couriers || []).map((courier) => (
                  <label key={courier.courier_id} className={selectedCourierId === String(courier.courier_id) ? 'courier-option selected' : 'courier-option'}>
                    <input
                      type="radio"
                      name="courier"
                      value={courier.courier_id}
                      checked={selectedCourierId === String(courier.courier_id)}
                      onChange={(event) => setSelectedCourierId(event.target.value)}
                    />
                    <strong>{courier.courier_name}</strong>
                    <span>{formatMoney(courier.freight_charge)} - {courier.etd || 'standard ETA'}</span>
                    <small>{courier.transport_mode || 'standard'}{courier.rating ? ` - ${courier.rating}/5` : ''}</small>
                  </label>
                ))}
              </div>
            </div>
          )}

          {txn.delivery_awb && (
            <div className="tracking-card">
              <div>
                <span>AWB</span>
                <strong>{txn.delivery_awb}</strong>
                <p>{tracking?.courier_name ? `${tracking.courier_name} - ` : ''}{tracking?.status || tracking?.current_status || txn.delivery_status || 'Tracking available'}</p>
              </div>
              <button className="secondary-button small" disabled={deliveryBusy} onClick={reloadTracking}><RefreshCcw size={15} /> Refresh</button>
            </div>
          )}

          {tracking?.timeline?.length > 0 && (
            <div className="tracking-timeline">
              {tracking.timeline.map((step) => (
                <div key={`${step.status}-${step.time}`}>
                  <strong>{step.status}</strong>
                  <span>{step.location} - {new Date(step.time).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}

          {isBuyer && txn.status === 'in_transit' && txn.delivery_awb && (
            <button className="primary-button" disabled={deliveryBusy} onClick={confirmDelivery}>
              <ClipboardCheck size={16} /> Confirm item received
            </button>
          )}
        </section>
      )}

      {txn.type === 'rental' && rental && (
        <section className="rental-return-panel">
          <div className="section-heading inline">
            <h2>{rentalPanelTitle}</h2>
            <span className="badge">{rental.status.replaceAll('_', ' ')}</span>
          </div>
          <div className="price-breakdown">
            <span>Rental dates <strong>{rental.start_date} to {rental.end_date}</strong></span>
            <span>Rent amount <strong>{formatMoney(rental.rent_amount)}</strong></span>
            <span>Deposit held <strong>{formatMoney(rental.deposit)}</strong></span>
            {rental.deposit_released !== null && rental.deposit_released !== undefined && (
              <span>Deposit released <strong>{formatMoney(rental.deposit_released)}</strong></span>
            )}
            {Number(rental.damage_deducted || 0) > 0 && (
              <span>Damage deduction <strong>{formatMoney(rental.damage_deducted)}</strong></span>
            )}
          </div>

          {rental.status === 'requested' && (
            <div className="rental-approval-panel">
              <ShieldCheck size={18} />
              <div>
                <strong>{isSeller ? 'Approve this rental request' : 'Waiting for seller approval'}</strong>
                <p>{isSeller
                  ? 'Confirm the item is available for these dates before the renter pays rent and deposit.'
                  : 'The seller checks availability first. Payment opens only after approval.'}</p>
              </div>
              {isSeller && (
                <div className="action-row">
                  <button className="primary-button small" type="button" disabled={rentalBusy} onClick={approveRentalRequest}>
                    <ClipboardCheck size={15} /> Approve
                  </button>
                  <button className="danger-button small" type="button" disabled={rentalBusy} onClick={declineRentalRequest}>
                    <XCircle size={15} /> Decline
                  </button>
                </div>
              )}
            </div>
          )}

          {rental.status === 'approved' && ['pending', 'payment_created'].includes(txn.status) && (
            <div className="rental-approval-panel approved">
              <CreditCard size={18} />
              <div>
                <strong>{isBuyer ? 'Rental approved' : 'Approved, waiting for payment'}</strong>
                <p>{isBuyer
                  ? 'Pay rent and refundable deposit now to hold the item in escrow.'
                  : 'The renter can now pay. Handoff opens after escrow is held.'}</p>
              </div>
              {isBuyer && (
                <button className="primary-button small" type="button" disabled={rentalBusy} onClick={payApprovedRental}>
                  <CreditCard size={15} /> Pay rental
                </button>
              )}
            </div>
          )}

          {rental.status === 'declined' && (
            <div className="warning-line">This rental request was declined. The listing is available again for other requests.</div>
          )}

          {rental.return_photo_urls?.length > 0 && (
            <div className="evidence-preview-grid">
              {rental.return_photo_urls.map((url) => <div key={url} className="evidence-tile"><img src={url} alt="Rental return proof" onError={(event) => applyImageFallback(event, 'Rental return proof')} /></div>)}
            </div>
          )}

          {rentalStateMessage && <div className="warning-line">{rentalStateMessage}</div>}

          {canSubmitReturn && (
            <div className="evidence-upload-block">
              <label className="upload-line strong">
                <ImagePlus size={18} /> Upload return proof photos
                <input type="file" accept="image/*" multiple hidden disabled={rentalBusy} onChange={uploadReturnPhotos} />
              </label>
              {returnProof.length > 0 && (
                <div className="evidence-preview-grid">
                  {returnProof.map((item) => <div key={item.path} className="evidence-tile"><img src={item.url} alt={item.name} onError={(event) => applyImageFallback(event, item.name)} /></div>)}
                </div>
              )}
              <button className="primary-button" disabled={rentalBusy || returnProof.length === 0} onClick={submitRentalReturn}>Submit return photos</button>
            </div>
          )}

          {canProcessRental && (
            <form className="rental-process-form" onSubmit={processRentalReturn}>
              {isAdmin ? (
                <div className="form-grid">
                  <label>Return status
                    <select value={returnDecision.return_status} onChange={(event) => setReturnDecision({ ...returnDecision, return_status: event.target.value })}>
                      <option value="returned_ok">Returned OK</option>
                      <option value="returned_damaged">Returned damaged</option>
                      <option value="disputed">Needs dispute review</option>
                    </select>
                  </label>
                  <label>Damage deduction
                    <input type="number" min="0" max={Number(rental.deposit || 0)} disabled={returnDecision.return_status === 'returned_ok'} value={returnDecision.damage_deducted} onChange={(event) => setReturnDecision({ ...returnDecision, damage_deducted: event.target.value })} />
                  </label>
                </div>
              ) : (
                <div className="warning-line">Owners can release the full deposit here. Damage deductions require admin review.</div>
              )}
              <button className="primary-button" disabled={rentalBusy}>{isAdmin ? 'Process deposit' : 'Release full deposit'}</button>
            </form>
          )}

          {rental.status === 'completed' && <div className="resolution-summary"><strong>Rental completed</strong><p>Deposit processing is final unless a dispute is opened separately.</p></div>}
          {rental.status === 'disputed' && <div className="warning-line">Rental return is disputed. Admin review is required.</div>}
        </section>
      )}

      {meetup && (
        <section className="meetup-panel handoff-panel">
          <div className="handoff-panel-header">
            <div>
              <span>Handoff checkpoint</span>
              <h2>Meetup arranged</h2>
            </div>
            <span className="badge">{meetup.status}</span>
          </div>
          <div className="handoff-details-grid">
            <article>
              <Calendar size={18} />
              <span>Time</span>
              <strong>{new Date(meetup.scheduled_time).toLocaleString()}</strong>
            </article>
            <article>
              <MapPin size={18} />
              <span>Location</span>
              <strong>{meetup.location_note}</strong>
            </article>
            <article>
              <ShieldCheck size={18} />
              <span>QR status</span>
              <strong>{meetup.qr_used ? 'Confirmed' : 'Waiting for scan'}</strong>
            </article>
          </div>
          {meetup.grace_timer_start && meetup.status === 'active' && <MeetupTimer startTime={meetup.grace_timer_start} onExpire={refresh} />}
          {isSeller && !meetup.qr_used && (
            <div className="qr-box">
              <QRCodeSVG value={meetup.qr_code} size={180} />
              <small>{meetup.qr_code}</small>
            </div>
          )}
          <div className="handoff-action-row">
            {isBuyer && !meetup.qr_used && <button className="primary-button" onClick={() => setScanner(true)}>Confirm QR</button>}
            {meetup.status === 'active' && <button className="danger-button" onClick={noShow}>File no-show</button>}
          </div>
        </section>
      )}
      {txn.status === 'return_window_open' && (
        <section className="return-window-panel">
          <div>
            <ClipboardCheck size={20} />
            <span>Return window active</span>
            <strong>Closes {new Date(txn.return_window_end).toLocaleString()}</strong>
          </div>
          <button className="secondary-button small" onClick={() => setDispute(true)}>File dispute</button>
        </section>
      )}
      {activeDispute && <DisputeCaseStatus dispute={activeDispute} onUpdated={setActiveDispute} />}
      </div>
      {scanner && <QRScanner onScan={confirmQr} onClose={() => setScanner(false)} />}
      {dispute && <DisputePanel transaction={txn} onClose={() => setDispute(false)} onCreated={refresh} />}
    </main>
  );
};

export default OrderTracking;
