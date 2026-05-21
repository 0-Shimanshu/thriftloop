import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hasManualDiscoveryFilter,
  hasPersonalizationPrefs,
  personalizationScore,
  personalizeListings
} from '../../client/src/utils/personalizedFeed.js';

const listings = [
  { id: '1', category: 'tops', size: 'M', title: 'Formal linen shirt', description: '', tags: [] },
  { id: '2', category: 'dress', size: 'S', title: 'Vintage floral dress', description: '', tags: ['occasion'] },
  { id: '3', category: 'outerwear', size: 'L', title: 'Black jacket', description: 'streetwear layer', tags: [] }
];

test('style preference scoring supports category size and vibe matches', () => {
  const prefs = { categories: ['dress'], sizes: ['S'], styles: ['vintage'] };

  assert.equal(personalizationScore(listings[1], prefs), 9);
  assert.equal(personalizationScore(listings[0], prefs), 0);
});

test('personalized feed reorders only when there are saved preferences and no manual discovery controls', () => {
  const prefs = { preferred_categories: ['outerwear'], preferred_sizes: ['L'], style_vibe: 'streetwear' };

  assert.equal(hasPersonalizationPrefs(prefs), true);
  assert.deepEqual(personalizeListings(listings, prefs, { sort: 'created_at' }).map((item) => item.id), ['3', '1', '2']);
  assert.deepEqual(personalizeListings(listings, prefs, { q: 'dress', sort: 'created_at' }).map((item) => item.id), ['1', '2', '3']);
  assert.deepEqual(personalizeListings(listings, prefs, { sort: 'price' }).map((item) => item.id), ['1', '2', '3']);
});

test('manual discovery detection treats filters and non-default sort as deliberate user choices', () => {
  assert.equal(hasManualDiscoveryFilter({ sort: 'created_at' }), false);
  assert.equal(hasManualDiscoveryFilter({ category: 'tops', sort: 'created_at' }), true);
  assert.equal(hasManualDiscoveryFilter({ sort: 'saves' }), true);
});

test('empty or malformed style preferences do not crash the feed', () => {
  assert.equal(hasPersonalizationPrefs(null), false);
  assert.equal(personalizationScore(listings[0], null), 0);
  assert.deepEqual(personalizeListings(listings, null, { sort: 'created_at' }), listings);
});
