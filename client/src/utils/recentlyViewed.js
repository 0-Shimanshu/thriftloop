export const RECENTLY_VIEWED_KEY = 'thriftloop_recently_viewed';
export const RECENTLY_VIEWED_LIMIT = 10;
export const LISTING_VIEW_THROTTLE_MS = 5000;

const listingViewPostTimes = new Map();

export const normalizeRecentlyViewedIds = (value) => {
  let items = value;
  if (typeof value === 'string') {
    try {
      items = JSON.parse(value);
    } catch {
      items = [];
    }
  }
  if (!Array.isArray(items)) return [];

  const seen = new Set();
  return items
    .map((item) => String(item || '').trim())
    .filter((item) => {
      if (!item || seen.has(item)) return false;
      seen.add(item);
      return true;
    })
    .slice(0, RECENTLY_VIEWED_LIMIT);
};

export const nextRecentlyViewedIds = (current, listingId) => {
  const id = String(listingId || '').trim();
  if (!id) return normalizeRecentlyViewedIds(current);
  return [id, ...normalizeRecentlyViewedIds(current).filter((item) => item !== id)]
    .slice(0, RECENTLY_VIEWED_LIMIT);
};

export const getRecentlyViewedIds = () => {
  if (typeof window === 'undefined') return [];
  return normalizeRecentlyViewedIds(window.localStorage.getItem(RECENTLY_VIEWED_KEY));
};

export const addRecentlyViewedListing = (listingId) => {
  if (typeof window === 'undefined') return [];
  const next = nextRecentlyViewedIds(getRecentlyViewedIds(), listingId);
  window.localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(next));
  return next;
};

export const shouldPostListingView = (listingId, now = Date.now()) => {
  const id = String(listingId || '').trim();
  if (!id) return false;

  const previous = listingViewPostTimes.get(id);
  if (Number.isFinite(previous) && now - previous < LISTING_VIEW_THROTTLE_MS) return false;

  listingViewPostTimes.set(id, now);
  return true;
};
