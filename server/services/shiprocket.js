import axios from 'axios';
import { requireEnv, missingEnv } from '../utils/integrationConfig.js';

let token;
let tokenExpiresAt = 0;

const requiredShiprocketAuthKeys = ['SHIPROCKET_EMAIL', 'SHIPROCKET_PASSWORD'];
const requiredShiprocketKeys = [...requiredShiprocketAuthKeys, 'SHIPROCKET_PICKUP_LOCATION'];
const baseUrl = () => String(process.env.SHIPROCKET_API_BASE_URL || 'https://apiv2.shiprocket.in/v1/external').replace(/\/$/, '');
const serviceabilityUrl = () => String(process.env.SHIPROCKET_SERVICEABILITY_URL || 'https://serviceability.shiprocket.in').replace(/\/$/, '');

export const shiprocketMode = (env = process.env) => String(env.SHIPROCKET_MODE || 'live').trim().toLowerCase();

export const shiprocketConfigStatus = (env = process.env) => {
  const missing = missingEnv(requiredShiprocketKeys, env);
  return { configured: missing.length === 0, mode: 'live', missing };
};

export const shiprocketAuthConfigStatus = (env = process.env) => {
  const missing = missingEnv(requiredShiprocketAuthKeys, env);
  return { configured: missing.length === 0, mode: 'live', missing };
};

const authenticate = async () => {
  requireEnv('shiprocket', requiredShiprocketAuthKeys);
  if (token && Date.now() < tokenExpiresAt) return token;

  const { data } = await axios.post(`${baseUrl()}/auth/login`, {
    email: process.env.SHIPROCKET_EMAIL,
    password: process.env.SHIPROCKET_PASSWORD
  });

  token = data.token;
  tokenExpiresAt = Date.now() + 8 * 24 * 60 * 60 * 1000;
  return token;
};

export const normalizePickupAddresses = (payload = {}) => {
  const addresses = payload.data?.shipping_address || payload.shipping_address || [];
  if (!Array.isArray(addresses)) return [];

  return addresses
    .map((address) => ({
      id: address.id || address.pickup_address_id || null,
      pickup_location: address.pickup_location || address.pickup_location_nickname || address.name || '',
      pin_code: String(address.pin_code || address.pincode || address.pin || ''),
      city: address.city || '',
      state: address.state || '',
      country: address.country || 'India'
    }))
    .filter((address) => address.pickup_location && address.pin_code);
};

export const normalizeCourierRates = (payload = {}) => {
  const couriers = payload.data?.available_courier_companies || payload.available_courier_companies || [];
  if (!Array.isArray(couriers)) return [];

  return couriers
    .map((courier) => ({
      courier_id: Number(courier.courier_company_id || courier.courier_id || courier.id || 0),
      courier_name: courier.courier_name || courier.name || 'Courier',
      freight_charge: Number(courier.freight_charge || courier.rate || courier.estimated_freight_charges || 0),
      etd: courier.etd || courier.estimated_delivery_days || courier.estimated_delivery_date || null,
      cutoff_time: courier.cutoff_time || null,
      transport_mode: courier.is_surface ? 'SURFACE' : courier.transportation_mode || courier.mode || null,
      rto_charges: Number(courier.rto_charges || 0),
      rating: Number(courier.rating || courier.courier_rating || 0)
    }))
    .filter((courier) => courier.courier_id && courier.courier_name)
    .sort((a, b) => a.freight_charge - b.freight_charge);
};

export const listPickupLocations = async () => {
  const authToken = await authenticate();
  const { data } = await axios.get(
    `${baseUrl()}/settings/company/pickup?limit=50&medium=thriftloop`,
    { headers: { Authorization: `Bearer ${authToken}`, 'Content-Type': 'application/json' } }
  );
  return normalizePickupAddresses(data);
};

export const resolvePickupLocation = async (pickupLocation = process.env.SHIPROCKET_PICKUP_LOCATION) => {
  const pickups = await listPickupLocations();
  const requested = String(pickupLocation || '').trim().toLowerCase();
  const selected = pickups.find((pickup) => pickup.pickup_location.toLowerCase() === requested) || pickups[0] || null;
  if (!selected) {
    throw new Error('No Shiprocket pickup address found. Add a pickup address in Shiprocket first.');
  }
  return selected;
};

export const getServiceabilityRates = async ({
  pickupPostcode,
  pickupLocation,
  deliveryPostcode,
  weight = 0.5,
  cod = false
} = {}) => {
  const destination = String(deliveryPostcode || '').trim();
  if (!/^\d{6}$/.test(destination)) throw new Error('A valid 6-digit delivery pincode is required');

  const pickup = pickupPostcode
    ? { pin_code: String(pickupPostcode).trim(), pickup_location: pickupLocation || 'Custom pickup' }
    : await resolvePickupLocation(pickupLocation);
  if (!/^\d{6}$/.test(String(pickup.pin_code))) throw new Error('A valid 6-digit pickup pincode is required');

  const packageWeight = Number(weight);
  if (!Number.isFinite(packageWeight) || packageWeight <= 0) throw new Error('Package weight must be greater than zero');

  const authToken = await authenticate();
  const params = new URLSearchParams({
    medium: 'thriftloop',
    pickup_postcode: String(pickup.pin_code),
    delivery_postcode: destination,
    weight: String(packageWeight),
    cod: cod ? '1' : '0'
  });
  const { data } = await axios.get(
    `${serviceabilityUrl()}/courier/ratingserviceability?${params.toString()}`,
    { headers: { Authorization: `Bearer ${authToken}`, 'Content-Type': 'application/json' } }
  );

  return {
    pickup,
    delivery_postcode: destination,
    weight: packageWeight,
    cod: Boolean(cod),
    couriers: normalizeCourierRates(data)
  };
};

export const extractAwbCode = (assignment = {}) => (
  assignment.awb_code
  || assignment.awb
  || assignment.response?.data?.awb_code
  || assignment.response?.data?.awb
  || null
);

export const assignAwb = async ({ shipmentId, courierId } = {}) => {
  if (!shipmentId) throw new Error('Shiprocket shipment_id is required for AWB assignment');
  const authToken = await authenticate();
  const payload = { shipment_id: shipmentId };
  if (courierId) payload.courier_id = courierId;

  const { data } = await axios.post(
    `${baseUrl()}/courier/assign/awb`,
    payload,
    { headers: { Authorization: `Bearer ${authToken}`, 'Content-Type': 'application/json' } }
  );
  return data;
};

export const createShipment = async (payload) => {
  requireEnv('shiprocket', requiredShiprocketKeys);
  const authToken = await authenticate();
  const { courier_id: courierId, ...orderPayload } = payload;

  const { data: order } = await axios.post(
    `${baseUrl()}/orders/create/adhoc`,
    orderPayload,
    { headers: { Authorization: `Bearer ${authToken}`, 'Content-Type': 'application/json' } }
  );

  const shipmentId = order.shipment_id || order.shipment?.id || order.data?.shipment_id;
  const awbAssignment = await assignAwb({ shipmentId, courierId });
  const awbCode = extractAwbCode(awbAssignment);
  if (!awbCode) {
    throw new Error('Shiprocket order was created but AWB assignment did not return an awb_code');
  }

  return {
    order,
    awb_assignment: awbAssignment,
    shipment_id: shipmentId,
    awb_code: awbCode,
    courier_name: awbAssignment.courier_name || awbAssignment.response?.data?.courier_name || null
  };
};

export const trackShipment = async (awb) => {
  const authToken = await authenticate();

  const { data } = await axios.get(
    `${baseUrl()}/courier/track/awb/${encodeURIComponent(awb)}`,
    { headers: { Authorization: `Bearer ${authToken}` } }
  );
  return data;
};
