import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPriceSuggestion } from '../utils/priceSuggestion.js';

test('price suggestion falls back to category defaults with condition multiplier', () => {
  const result = buildPriceSuggestion({
    category: 'dress',
    condition: 'C',
    prices: [1200],
    currentPrice: 700
  });

  assert.equal(result.based_on, 'category_defaults');
  assert.equal(result.sample_size, 1);
  assert.deepEqual(result.suggestion, { min: 488, avg: 975, max: 1800 });
  assert.equal(result.current_price_position, 'within_range');
});

test('price suggestion uses historical quartiles when enough sales exist', () => {
  const result = buildPriceSuggestion({
    category: 'tops',
    condition: 'A',
    prices: [400, 600, 800, 1000, 1200],
    currentPrice: 1600
  });

  assert.equal(result.based_on, 'historical_sales');
  assert.equal(result.sample_size, 5);
  assert.deepEqual(result.suggestion, { min: 720, avg: 960, max: 1200 });
  assert.equal(result.current_price_position, 'above_range');
});

test('price suggestion rejects unknown category or condition', () => {
  assert.equal(buildPriceSuggestion({ category: 'invalid', condition: 'B' }), null);
  assert.equal(buildPriceSuggestion({ category: 'tops', condition: 'Z' }), null);
});

