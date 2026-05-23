const manualDiscoveryKeys = [
  'q',
  'category',
  'size',
  'condition',
  'locality',
  'available_for',
  'gender_target',
  'min_price',
  'max_price'
];

const normalizeList = (...values) => values
  .flatMap((value) => (Array.isArray(value) ? value : [value]))
  .filter(Boolean)
  .map((value) => String(value).trim().toLowerCase())
  .filter(Boolean);

export const hasManualDiscoveryFilter = (filters = {}) => (
  manualDiscoveryKeys.some((key) => Boolean(filters[key])) ||
  (filters.sort && filters.sort !== 'created_at')
);

export const normalizedStylePrefs = (prefs = {}) => {
  const source = prefs && typeof prefs === 'object' ? prefs : {};

  return {
    categories: new Set(normalizeList(
      source.categories,
      source.preferred_categories,
      source.preferredCategories
    )),
    sizes: new Set(normalizeList(
      source.sizes,
      source.preferred_sizes,
      source.preferredSizes
    )),
    styles: new Set(normalizeList(
      source.styles,
      source.vibes,
      source.style_vibe,
      source.styleVibe
    ))
  };
};

export const hasPersonalizationPrefs = (prefs = {}) => {
  const normalized = normalizedStylePrefs(prefs);
  return Boolean(normalized.categories.size || normalized.sizes.size || normalized.styles.size);
};

export const personalizationScore = (listing = {}, prefs = {}) => {
  const { categories, sizes, styles } = normalizedStylePrefs(prefs);
  const category = String(listing.category || '').toLowerCase();
  const size = String(listing.size || '').toLowerCase();
  const searchableText = [
    listing.title,
    listing.description,
    ...(Array.isArray(listing.tags) ? listing.tags : [])
  ].filter(Boolean).join(' ').toLowerCase();

  let score = 0;
  if (categories.has(category)) score += 4;
  if (sizes.has(size)) score += 3;
  for (const style of styles) {
    if (searchableText.includes(style)) {
      score += 2;
      break;
    }
  }
  return score;
};

export const personalizeListings = (items = [], prefs = {}, filters = {}) => {
  if (!Array.isArray(items) || !items.length) return [];
  if (!hasPersonalizationPrefs(prefs) || hasManualDiscoveryFilter(filters)) return items;

  const ranked = items.map((item, index) => ({
    item,
    index,
    score: personalizationScore(item, prefs)
  }));
  if (!ranked.some(({ score }) => score > 0)) return items;

  return ranked
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ item }) => item);
};
