import express from 'express';
import { authGuard } from '../middleware/authGuard.js';
import {
  createShipment,
  getServiceabilityRates,
  listPickupLocations,
  trackShipment
} from '../services/shiprocket.js';
import { supabase } from '../services/supabase.js';
import { asyncHandler, fail, ok } from '../utils/http.js';

const router = express.Router();

router.get('/pickups', authGuard, asyncHandler(async (req, res) => {
  if (req.profile?.role !== 'admin') {
    return fail(res, 403, 'Only admin can inspect pickup locations');
  }
  const pickups = await listPickupLocations();
  ok(res, pickups);
}));

router.get('/rates/:transactionId', authGuard, asyncHandler(async (req, res) => {
  const { data: txn } = await supabase
    .from('transactions')
    .select('buyer_id, seller_id, delivery_address')
    .eq('id', req.params.transactionId)
    .maybeSingle();
  if (!txn) return fail(res, 404, 'Transaction not found');
  if (txn.seller_id !== req.user.id && txn.buyer_id !== req.user.id && req.profile?.role !== 'admin') {
    return fail(res, 403, 'Not part of this transaction');
  }

  const deliveryPincode = txn.delivery_address?.pincode || req.query.delivery_pincode;
  const rates = await getServiceabilityRates({
    deliveryPostcode: deliveryPincode,
    pickupPostcode: req.query.pickup_postcode,
    weight: req.query.weight || 0.5,
    cod: req.query.cod === 'true' || req.query.cod === '1'
  });
  ok(res, rates);
}));

router.post('/create', authGuard, asyncHandler(async (req, res) => {
  const { transaction_id, package_details = {} } = req.body;
  const { data: txn } = await supabase
    .from('transactions')
    .select('*, listing:listings(title, price)')
    .eq('id', transaction_id)
    .maybeSingle();
  if (!txn) return fail(res, 404, 'Transaction not found');
  if (txn.seller_id !== req.user.id) return fail(res, 403, 'Only seller can create shipment');
  if (txn.status !== 'escrow_held') return fail(res, 400, 'Payment must be held before shipment');
  if (txn.delivery_type !== 'delivery') return fail(res, 400, 'Choose delivery before creating shipment');
  if (txn.delivery_awb) return fail(res, 409, 'Shipment already exists for this order');

  const buyerDetails = txn.delivery_address || {};
  const missing = ['name', 'phone', 'address', 'city', 'pincode'].filter((field) => !buyerDetails[field]);
  if (missing.length) return fail(res, 400, `Buyer delivery address is missing: ${missing.join(', ')}`);

  const shipment = await createShipment({
    order_id: `TL-${txn.id.slice(0, 8)}`,
    order_date: new Date().toISOString().slice(0, 10),
    pickup_location: process.env.SHIPROCKET_PICKUP_LOCATION || 'Primary',
    billing_customer_name: buyerDetails.name,
    billing_address: buyerDetails.address,
    billing_city: buyerDetails.city,
    billing_pincode: buyerDetails.pincode,
    billing_country: 'India',
    billing_email: buyerDetails.email || 'buyer@example.com',
    billing_phone: buyerDetails.phone,
    shipping_is_billing: true,
    order_items: [{ name: txn.listing?.title || 'Thrift item', sku: txn.id, units: 1, selling_price: txn.amount }],
    payment_method: 'Prepaid',
    sub_total: txn.amount,
    length: Number(package_details.length || 30),
    breadth: Number(package_details.breadth || 20),
    height: Number(package_details.height || 5),
    weight: Number(package_details.weight || 0.5),
    courier_id: package_details.courier_id || process.env.SHIPROCKET_COURIER_ID || undefined
  });

  const awb = shipment.awb_code || shipment.awb || shipment.shipment_id;
  const { data, error } = await supabase
    .from('transactions')
    .update({
      status: 'in_transit',
      delivery_awb: awb,
      delivery_status: 'shipment_created',
      delivery_type: 'delivery'
    })
    .eq('id', txn.id)
    .select()
    .single();
  if (error) return fail(res, 400, 'Could not save shipment');

  await supabase.from('notifications').insert({
    user_id: txn.buyer_id,
    type: 'delivery_update',
    title: 'Shipment created',
    content: `Your order is ready for delivery. AWB: ${awb}.`,
    metadata: { transaction_id: txn.id, awb }
  });

  ok(res, { shipment, transaction: data });
}));

router.get('/track/:awb', authGuard, asyncHandler(async (req, res) => {
  const { data: txn } = await supabase
    .from('transactions')
    .select('buyer_id, seller_id')
    .eq('delivery_awb', req.params.awb)
    .maybeSingle();
  if (!txn) return fail(res, 404, 'Shipment not found');
  if (txn.buyer_id !== req.user.id && txn.seller_id !== req.user.id && req.profile?.role !== 'admin') {
    return fail(res, 403, 'Not part of this shipment');
  }
  const data = await trackShipment(req.params.awb);
  ok(res, data);
}));

export default router;
