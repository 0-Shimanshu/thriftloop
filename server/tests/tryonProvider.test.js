import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRapidApiTryOnPayload,
  callTryOnApi,
  getTryOnProvider,
  isApi4AiDemoProvider,
  isRapidApiFormProvider
} from '../services/tryon.js';

test('try-on provider falls back to explicit mock mode without API config', () => {
  assert.deepEqual(getTryOnProvider({}), { provider: 'mock', is_mock: true });
  assert.deepEqual(getTryOnProvider({ TRYON_API_URL: 'https://example.com/tryon' }), { provider: 'mock', is_mock: true });
  assert.deepEqual(getTryOnProvider({ TRYON_API_KEY: 'secret' }), { provider: 'mock', is_mock: true });
});

test('API4AI demo try-on provider works without a secret key', () => {
  const demoUrl = 'https://demo.api4ai.cloud/virtual-try-on/v1/results';
  assert.equal(isApi4AiDemoProvider(demoUrl), true);
  assert.equal(isApi4AiDemoProvider('https://api4.ai/virtual-try-on'), false);
  assert.deepEqual(
    getTryOnProvider({ TRYON_API_URL: demoUrl }),
    { provider: 'api4ai_demo', is_mock: false }
  );
});

test('try-on provider labels RapidAPI and custom integrations', () => {
  assert.deepEqual(
    getTryOnProvider({ TRYON_API_URL: 'https://virtual-try-on.p.rapidapi.com/run', TRYON_API_KEY: 'secret' }),
    { provider: 'rapidapi', is_mock: false }
  );
  assert.deepEqual(
    getTryOnProvider({ TRYON_API_URL: 'https://api.example.com/tryon', TRYON_API_KEY: 'secret' }),
    { provider: 'custom', is_mock: false }
  );
});

test('virtual try-on RapidAPI host uses form encoded payload fields', () => {
  assert.equal(isRapidApiFormProvider('https://virtual-try-on7.p.rapidapi.com/results'), true);
  assert.equal(isRapidApiFormProvider('https://other-provider.p.rapidapi.com/results'), false);

  const payload = buildRapidApiTryOnPayload({
    clothingUrl: 'https://example.com/apparel.jpg',
    personBase64: 'data:image/jpeg;base64,cGVyc29u'
  });

  assert.equal(payload.get('image'), 'cGVyc29u');
  assert.equal(payload.get('url'), '');
  assert.equal(payload.get('image-apparel'), '');
  assert.equal(payload.get('url-apparel'), 'https://example.com/apparel.jpg');
});

test('mock try-on API returns the submitted photo buffer with metadata', async () => {
  const previousUrl = process.env.TRYON_API_URL;
  const previousKey = process.env.TRYON_API_KEY;
  delete process.env.TRYON_API_URL;
  delete process.env.TRYON_API_KEY;

  try {
    const photo = Buffer.from('demo-image').toString('base64');
    const result = await callTryOnApi({ clothingUrl: 'https://example.com/item.jpg', personBase64: photo });
    assert.equal(result.provider, 'mock');
    assert.equal(result.is_mock, true);
    assert.equal(result.buffer.toString(), 'demo-image');
  } finally {
    if (previousUrl === undefined) delete process.env.TRYON_API_URL;
    else process.env.TRYON_API_URL = previousUrl;
    if (previousKey === undefined) delete process.env.TRYON_API_KEY;
    else process.env.TRYON_API_KEY = previousKey;
  }
});

test('live provider failure returns a demo fallback without throwing', async () => {
  const previousUrl = process.env.TRYON_API_URL;
  const previousKey = process.env.TRYON_API_KEY;
  const previousTimeout = process.env.TRYON_API_TIMEOUT_MS;
  process.env.TRYON_API_URL = 'http://127.0.0.1:1/results';
  process.env.TRYON_API_KEY = 'test-key';
  process.env.TRYON_API_TIMEOUT_MS = '100';

  try {
    const photo = Buffer.from('fallback-image').toString('base64');
    const result = await callTryOnApi({ clothingUrl: 'https://example.com/item.jpg', personBase64: photo });
    assert.equal(result.provider, 'custom_fallback');
    assert.equal(result.is_mock, true);
    assert.equal(result.buffer.toString(), 'fallback-image');
    assert.ok(result.provider_error);
  } finally {
    if (previousUrl === undefined) delete process.env.TRYON_API_URL;
    else process.env.TRYON_API_URL = previousUrl;
    if (previousKey === undefined) delete process.env.TRYON_API_KEY;
    else process.env.TRYON_API_KEY = previousKey;
    if (previousTimeout === undefined) delete process.env.TRYON_API_TIMEOUT_MS;
    else process.env.TRYON_API_TIMEOUT_MS = previousTimeout;
  }
});
