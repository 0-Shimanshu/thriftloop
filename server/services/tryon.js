import axios from 'axios';
import FormData from 'form-data';
import { supabase } from './supabase.js';

const stripImagePrefix = (value) => String(value || '').replace(/^data:image\/\w+;base64,/, '');

const toBuffer = (value) => {
  return Buffer.from(stripImagePrefix(value), 'base64');
};

const providerTimeoutMs = () => {
  const value = Number(process.env.TRYON_API_TIMEOUT_MS || 45000);
  return Number.isFinite(value) && value > 0 ? value : 45000;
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

const rapidApiHost = (url = '') => {
  const hostMatch = String(url).match(/https?:\/\/([^/]+)/);
  return hostMatch?.[1] || '';
};

export const isRapidApiFormProvider = (url = process.env.TRYON_API_URL) => (
  rapidApiHost(url) === 'virtual-try-on7.p.rapidapi.com'
);

export const isApi4AiDemoProvider = (url = process.env.TRYON_API_URL) => (
  rapidApiHost(url) === 'demo.api4ai.cloud' &&
  String(url).includes('/virtual-try-on/')
);

export const getTryOnProvider = (env = process.env) => {
  if (!env.TRYON_API_URL) {
    return { provider: 'mock', is_mock: true };
  }
  if (isApi4AiDemoProvider(env.TRYON_API_URL)) {
    return { provider: 'api4ai_demo', is_mock: false };
  }
  if (!env.TRYON_API_KEY) {
    return { provider: 'mock', is_mock: true };
  }
  if (env.TRYON_API_URL.includes('rapidapi.com')) {
    return { provider: 'rapidapi', is_mock: false };
  }
  return { provider: 'custom', is_mock: false };
};

export const buildRapidApiTryOnPayload = ({ clothingUrl, personBase64 }) => {
  const payload = new URLSearchParams();
  payload.set('image', stripImagePrefix(personBase64));
  payload.set('url', '');
  payload.set('image-apparel', '');
  payload.set('url-apparel', clothingUrl);
  return payload;
};

const looksLikeBase64Image = (value) => {
  const clean = stripImagePrefix(value).trim();
  if (clean.length < 128 || /[^a-zA-Z0-9+/=]/.test(clean)) return false;
  const buffer = Buffer.from(clean, 'base64');
  return (
    buffer.subarray(0, 2).equals(Buffer.from([0xff, 0xd8])) ||
    buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ||
    buffer.subarray(0, 4).toString('ascii') === 'RIFF'
  );
};

const findOutputImage = (value) => {
  if (!value) return null;
  if (typeof value === 'string') {
    if (/^data:image\//i.test(value) || looksLikeBase64Image(value)) return { type: 'base64', value };
    if (/^https?:\/\//i.test(value)) return { type: 'url', value };
    return null;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findOutputImage(item);
      if (found) return found;
    }
    return null;
  }
  if (typeof value === 'object') {
    const preferredKeys = [
      'result',
      'results',
      'entities',
      'output',
      'outputs',
      'image',
      'image_base64',
      'output_base64',
      'result_url',
      'output_url',
      'image_url',
      'generated_image',
      'generated_image_url',
      'data'
    ];
    for (const key of preferredKeys) {
      if (key in value) {
        const found = findOutputImage(value[key]);
        if (found) return found;
      }
    }
  }
  return null;
};

const fetchOutputImage = async (output, providerInfo) => {
  if (!output) throw new Error('provider JSON did not include an output image');
  if (output.type === 'base64') return { ...providerInfo, buffer: toBuffer(output.value) };
  const image = await axios.get(output.value, {
    responseType: 'arraybuffer',
    timeout: providerTimeoutMs()
  });
  return { ...providerInfo, buffer: Buffer.from(image.data) };
};

const callRapidApiFormProvider = async ({ clothingUrl, personBase64, providerInfo }) => {
  const response = await axios.post(
    process.env.TRYON_API_URL,
    buildRapidApiTryOnPayload({ clothingUrl, personBase64 }),
    {
      headers: {
        'x-rapidapi-key': process.env.TRYON_API_KEY,
        'x-rapidapi-host': rapidApiHost(process.env.TRYON_API_URL),
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      timeout: providerTimeoutMs()
    }
  );
  return fetchOutputImage(findOutputImage(response.data), providerInfo);
};

const callApi4AiDemoProvider = async ({ clothingUrl, personBase64, providerInfo }) => {
  const form = new FormData();
  form.append('image', toBuffer(personBase64), { filename: 'person.jpg', contentType: 'image/jpeg' });
  form.append('url-apparel', clothingUrl);

  const response = await axios.post(process.env.TRYON_API_URL, form, {
    headers: form.getHeaders(),
    timeout: providerTimeoutMs()
  });

  return fetchOutputImage(findOutputImage(response.data), providerInfo);
};

export const callTryOnApi = async ({ clothingUrl, personBase64 }) => {
  const providerInfo = getTryOnProvider();

  if (providerInfo.is_mock) {
    return demoTryOnResult(personBase64, providerInfo);
  }

  try {
    if (isRapidApiFormProvider()) {
      return await callRapidApiFormProvider({ clothingUrl, personBase64, providerInfo });
    }

    if (isApi4AiDemoProvider()) {
      return await callApi4AiDemoProvider({ clothingUrl, personBase64, providerInfo });
    }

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
      return await fetchOutputImage(findOutputImage(json), providerInfo);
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
