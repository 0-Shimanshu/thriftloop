import axios from 'axios';
import FormData from 'form-data';
import { supabase } from './supabase.js';

const toBuffer = (value) => {
  const clean = String(value || '').replace(/^data:image\/\w+;base64,/, '');
  return Buffer.from(clean, 'base64');
};

const providerTimeoutMs = () => {
  const value = Number(process.env.TRYON_API_TIMEOUT_MS || 15000);
  return Number.isFinite(value) && value > 0 ? value : 15000;
};

const providerFailureMessage = (error) => {
  if (error.response?.status) {
    return `provider responded with ${error.response.status}`;
  }
  if (error.code) return error.code;
  return error.message || 'provider request failed';
};

const demoTryOnResult = (personBase64, metadata = {}) => ({
  provider: 'mock',
  is_mock: true,
  ...metadata,
  buffer: toBuffer(personBase64)
});

export const getTryOnProvider = (env = process.env) => {
  if (!env.TRYON_API_URL || !env.TRYON_API_KEY) {
    return { provider: 'mock', is_mock: true };
  }
  if (env.TRYON_API_URL.includes('rapidapi.com')) {
    return { provider: 'rapidapi', is_mock: false };
  }
  return { provider: 'custom', is_mock: false };
};

export const callTryOnApi = async ({ clothingUrl, personBase64 }) => {
  const providerInfo = getTryOnProvider();

  if (providerInfo.is_mock) {
    return demoTryOnResult(personBase64, providerInfo);
  }

  try {
    const form = new FormData();
    form.append(process.env.TRYON_API_CLOTHING_FIELD || 'clothing', clothingUrl);
    form.append(
      process.env.TRYON_API_PERSON_FIELD || 'person',
      toBuffer(personBase64),
      { filename: 'person.jpg', contentType: 'image/jpeg' }
    );

    const headers = form.getHeaders();
    if (process.env.TRYON_API_URL.includes('rapidapi.com')) {
      headers['X-RapidAPI-Key'] = process.env.TRYON_API_KEY;
      const hostMatch = process.env.TRYON_API_URL.match(/https?:\/\/([^/]+)/);
      if (hostMatch) headers['X-RapidAPI-Host'] = hostMatch[1];
    } else {
      headers['Authorization'] = `Bearer ${process.env.TRYON_API_KEY}`;
    }

    const response = await axios.post(process.env.TRYON_API_URL, form, {
      headers,
      responseType: 'arraybuffer',
      timeout: providerTimeoutMs()
    });

    const contentType = response.headers['content-type'] || '';

    if (contentType.includes('application/json')) {
      const json = JSON.parse(Buffer.from(response.data).toString('utf8'));
      const base64 = json.image || json.result || json.output_base64;
      if (base64) return { ...providerInfo, buffer: toBuffer(base64) };

      const url = json.url || json.result_url || json.output_url;
      if (url) {
        const image = await axios.get(url, {
          responseType: 'arraybuffer',
          timeout: providerTimeoutMs()
        });
        return { ...providerInfo, buffer: Buffer.from(image.data) };
      }

      throw new Error('provider JSON did not include an output image');
    }

    return { ...providerInfo, buffer: Buffer.from(response.data) };
  } catch (error) {
    const provider_error = providerFailureMessage(error);
    console.warn(`Try-on provider failed; using demo fallback: ${provider_error}`);
    return demoTryOnResult(personBase64, {
      provider: `${providerInfo.provider}_fallback`,
      provider_error
    });
  }
};

export const uploadTryOnResult = async ({ userId, buffer }) => {
  const path = `results/${userId}/${Date.now()}.jpg`;
  const { error } = await supabase.storage.from('tryon-results').upload(path, buffer, {
    contentType: 'image/jpeg',
    upsert: false
  });
  if (error) throw error;

  const { data } = await supabase.storage.from('tryon-results').createSignedUrl(path, 60 * 60 * 24);
  return { storage_path: path, result_url: data?.signedUrl || null };
};
