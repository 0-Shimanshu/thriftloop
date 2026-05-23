import express from 'express';
import { authGuard, optionalAuthGuard } from '../middleware/authGuard.js';
import { supabase } from '../services/supabase.js';
import { buildConditionSuggestion } from '../utils/conditionSuggestion.js';
import { asyncHandler, fail, ok } from '../utils/http.js';
import {
  canDelistListing,
  canRelistListing,
  canRemoveListing,
  shouldBlockDelistForSwap,
  shouldCancelSwapOnDelist
} from '../utils/listingLifecycle.js';
import { canViewListingDetail } from '../utils/listingVisibility.js';
import {
  hasValidRentalPricing,
  rentOnlyFallbackPrice,
  requiresListingPrice,
  requiresRentalPricing,
  validateAvailableFor
} from '../utils/listingAvailability.js';
import { buildPriceSuggestion } from '../utils/priceSuggestion.js';
import { buildWishlistPriceDropNotification, isPriceDrop } from '../utils/wishlistNotifications.js';

const router = express.Router();

const parseNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const escapeSearchTerm = (value = '') => String(value)
  .replace(/[,%]/g, ' ')
  .trim();

const genderTargets = new Set(['men', 'women', 'unisex']);

const parseGenderTarget = (value, fallback = 'unisex') => {
  const normalized = String(value || fallback).trim().toLowerCase();
  return genderTargets.has(normalized) ? normalized : null;
};

const inferListingGenderTarget = (listing = {}) => {
  const storedTarget = parseGenderTarget(listing.gender_target, '');
  if (storedTarget) return storedTarget;

  const text = [
    listing.title,
    listing.description,
    listing.category,
    ...(Array.isArray(listing.tags) ? listing.tags : [])
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (/\b(dress|dresses|skirt|saree|kurti|dupatta|lehenga|blouse|heel|heels|sandal|sandals|necklace|jewellery|jewelry|women|woman|female|ladies)\b/.test(text)) {
    return 'women';
  }
  if (/\b(men|mens|male|trouser|trousers|loafers|blazer|cargo|joggers)\b/.test(text)) {
    return 'men';
  }
  return 'unisex';
};

const matchesGenderTarget = (listing, target) => {
  const inferredTarget = inferListingGenderTarget(listing);
  return target === 'unisex'
    ? inferredTarget === 'unisex'
    : inferredTarget === target || inferredTarget === 'unisex';
};

router.get('/trending', asyncHandler(async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit || '12', 10), 30);
  const { data, error } = await supabase
    .from('listings')
    .select('*, seller:users!seller_id(id, name, avatar_url, locality, trust_score, verified)')
    .eq('status', 'active')
    .order('saves', { ascending: false })
    .order('views', { ascending: false })
    .limit(limit);
  if (error) return fail(res, 400, 'Could not load trending listings');
  ok(res, data || []);
}));

router.get('/me/all', authGuard, asyncHandler(async (req, res) => {
  let query = supabase
    .from('listings')
    .select('*')
    .eq('seller_id', req.user.id)
    .order('created_at', { ascending: false });
  if (req.query.status) query = query.eq('status', req.query.status);
  const { data, error } = await query;
  if (error) return fail(res, 400, 'Could not load your listings');
  ok(res, data || []);
}));

router.get('/', asyncHandler(async (req, res) => {
  const {
    q,
    category,
    size,
    condition,
    locality,
    available_for,
    gender_target,
    sort = 'created_at',
    order = 'desc'
  } = req.query;
  const page = Math.max(parseInt(req.query.page || '1', 10), 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit || '20', 10), 1), 60);
  const offset = (page - 1) * limit;
  const parsedGenderTarget = gender_target ? parseGenderTarget(gender_target, '') : null;
  if (gender_target && !parsedGenderTarget) return fail(res, 400, 'Invalid gender filter');

  let query = supabase
    .from('listings')
    .select('*, seller:users!seller_id(id, name, avatar_url, locality, trust_score, verified)', { count: 'exact' })
    .eq('status', 'active');

  const searchTerm = escapeSearchTerm(q);
  if (searchTerm) query = query.or(`title.ilike.%${searchTerm}%,description.ilike.%${searchTerm}%,locality.ilike.%${searchTerm}%`);
  if (category) query = query.eq('category', category);
  if (size) query = query.eq('size', size);
  if (condition) query = query.eq('condition', condition);
  if (locality) query = query.ilike('locality', `%${locality}%`);
  if (available_for) query = query.contains('available_for', [available_for]);

  const minPrice = parseNumber(req.query.min_price);
  const maxPrice = parseNumber(req.query.max_price);
  if (minPrice !== null) query = query.gte('price', minPrice);
  if (maxPrice !== null) query = query.lte('price', maxPrice);

  const allowedSort = ['created_at', 'price', 'views', 'saves'];
  query = query.order(allowedSort.includes(sort) ? sort : 'created_at', { ascending: order === 'asc' });
  query = parsedGenderTarget
    ? query.limit(Math.min(Math.max(offset + limit * 8, 180), 700))
    : query.range(offset, offset + limit - 1);

  const { data, error, count } = await query;
  if (error) return fail(res, 400, 'Could not load listings');

  let listings = data || [];
  let total = count || 0;
  if (parsedGenderTarget) {
    const filteredListings = listings.filter((listing) => matchesGenderTarget(listing, parsedGenderTarget));
    total = filteredListings.length;
    listings = filteredListings.slice(offset, offset + limit);
  }

  ok(res, {
    listings,
    total,
    page,
    total_pages: Math.ceil(total / limit)
  });
}));

const loadComparableSoldPrices = async (category, condition) => {
  const { data } = await supabase
    .from('listings')
    .select('price')
    .eq('category', category)
    .eq('condition', condition)
    .eq('status', 'sold')
    .limit(80);
  return (data || []).map((item) => item.price);
};

router.get('/price-suggestion', authGuard, asyncHandler(async (req, res) => {
  const { category, condition, price } = req.query;
  const validInput = buildPriceSuggestion({ category, condition, currentPrice: price });
  if (!validInput) return fail(res, 400, 'Valid category and condition are required');

  const suggestion = buildPriceSuggestion({
    category,
    condition,
    prices: await loadComparableSoldPrices(category, condition),
    currentPrice: price
  });
  ok(res, suggestion);
}));

router.get('/:id', optionalAuthGuard, asyncHandler(async (req, res) => {
  const { data, error } = await supabase
    .from('listings')
    .select('*, seller:users!seller_id(id, name, avatar_url, locality, bio, trust_score, verified, total_sales)')
    .eq('id', req.params.id)
    .maybeSingle();
  if (error || !data) return fail(res, 404, 'Listing not found');
  if (!canViewListingDetail({ listing: data, userId: req.user?.id, role: req.profile?.role })) {
    return fail(res, 404, 'Listing not found');
  }
  ok(res, data);
}));

router.post('/:id/view', asyncHandler(async (req, res) => {
  await supabase.rpc('increment_listing_views', { listing_id: req.params.id });
  ok(res, { viewed: true });
}));

router.post('/', authGuard, asyncHandler(async (req, res) => {
  const {
    title,
    description,
    category,
    size,
    condition,
    gender_target = 'unisex',
    price,
    available_for = ['buy'],
    images,
    image_paths = [],
    tags = [],
    locality,
    rental_price_per_day,
    rental_deposit
  } = req.body;

  if (!title || !category || !size || !condition) {
    return fail(res, 400, 'Title, category, size, and condition are required');
  }
  if (!Array.isArray(images) || images.length < 3) {
    return fail(res, 400, 'At least 3 listing photos are required');
  }
  const availability = validateAvailableFor(available_for);
  if (!availability.ok) return fail(res, 400, availability.message);
  const listingGenderTarget = parseGenderTarget(gender_target);
  if (!listingGenderTarget) return fail(res, 400, 'Gender target must be men, women, or unisex');

  const needsListingPrice = requiresListingPrice(availability.modes);
  if (needsListingPrice && !(Number(price) > 0)) {
    return fail(res, 400, 'Buy price or swap value is required');
  }

  if (requiresRentalPricing(availability.modes) && !hasValidRentalPricing({
    pricePerDay: rental_price_per_day,
    deposit: rental_deposit
  })) {
    return fail(res, 400, 'Rental price and deposit are required for rental listings');
  }
  const storedPrice = needsListingPrice
    ? Number(price)
    : rentOnlyFallbackPrice({ pricePerDay: rental_price_per_day, deposit: rental_deposit });
  if (!(storedPrice > 0)) return fail(res, 400, 'Rental price and deposit are required for rent-only listings');

  const { data, error } = await supabase
    .from('listings')
    .insert({
      seller_id: req.user.id,
      title,
      description,
      category,
      size,
      condition,
      gender_target: listingGenderTarget,
      condition_suggestion: buildConditionSuggestion({ condition, title, description, tags })?.condition_suggestion || condition,
      price: storedPrice,
      available_for: availability.modes,
      images,
      image_paths,
      tags,
      locality: locality || req.profile?.locality,
      rental_price_per_day: rental_price_per_day ? Number(rental_price_per_day) : null,
      rental_deposit: rental_deposit ? Number(rental_deposit) : null
    })
    .select()
    .single();
  if (error) return fail(res, 400, error.message);
  ok(res, data, 201);
}));

router.put('/:id', authGuard, asyncHandler(async (req, res) => {
  const { data: listing } = await supabase.from('listings').select('*').eq('id', req.params.id).maybeSingle();
  if (!listing) return fail(res, 404, 'Listing not found');
  if (listing.seller_id !== req.user.id) return fail(res, 403, 'Only the seller can edit this listing');
  if (['sold', 'reserved', 'rented'].includes(listing.status)) return fail(res, 400, 'Cannot edit a locked listing');

  const allowed = ['title', 'description', 'category', 'size', 'condition', 'gender_target', 'price', 'available_for', 'images', 'image_paths', 'tags', 'locality', 'rental_price_per_day', 'rental_deposit'];
  const updates = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }
  if (updates.images && updates.images.length < 3) return fail(res, 400, 'At least 3 photos are required');

  const nextAvailableFor = updates.available_for !== undefined ? updates.available_for : listing.available_for;
  const availability = validateAvailableFor(nextAvailableFor);
  if (!availability.ok) return fail(res, 400, availability.message);
  if (updates.available_for !== undefined) updates.available_for = availability.modes;
  if (updates.gender_target !== undefined) {
    const parsedGenderTarget = parseGenderTarget(updates.gender_target);
    if (!parsedGenderTarget) return fail(res, 400, 'Gender target must be men, women, or unisex');
    updates.gender_target = parsedGenderTarget;
  }

  const nextRentalPrice = updates.rental_price_per_day !== undefined ? updates.rental_price_per_day : listing.rental_price_per_day;
  const nextRentalDeposit = updates.rental_deposit !== undefined ? updates.rental_deposit : listing.rental_deposit;
  if (requiresRentalPricing(availability.modes) && !hasValidRentalPricing({
    pricePerDay: nextRentalPrice,
    deposit: nextRentalDeposit
  })) {
    return fail(res, 400, 'Rental price and deposit are required for rental listings');
  }
  const needsListingPrice = requiresListingPrice(availability.modes);
  const nextPrice = updates.price !== undefined ? updates.price : listing.price;
  if (needsListingPrice && !(Number(nextPrice) > 0)) {
    return fail(res, 400, 'Buy price or swap value is required');
  }

  if (requiresRentalPricing(availability.modes)) {
    if (updates.rental_price_per_day !== undefined) updates.rental_price_per_day = Number(updates.rental_price_per_day);
    if (updates.rental_deposit !== undefined) updates.rental_deposit = Number(updates.rental_deposit);
  } else {
    updates.rental_price_per_day = null;
    updates.rental_deposit = null;
  }
  if (needsListingPrice) {
    if (updates.price !== undefined) updates.price = Number(updates.price);
  } else {
    updates.price = rentOnlyFallbackPrice({
      pricePerDay: nextRentalPrice,
      deposit: nextRentalDeposit
    });
    if (!(updates.price > 0)) return fail(res, 400, 'Rental price and deposit are required for rent-only listings');
  }

  if (['title', 'description', 'condition', 'tags'].some((key) => updates[key] !== undefined)) {
    const nextListing = { ...listing, ...updates };
    updates.condition_suggestion = buildConditionSuggestion(nextListing)?.condition_suggestion || nextListing.condition;
  }

  const { data, error } = await supabase.from('listings').update(updates).eq('id', req.params.id).select().single();
  if (error) return fail(res, 400, 'Could not update listing');

  if (updates.price !== undefined && needsListingPrice && isPriceDrop(listing.price, updates.price)) {
    const { data: saves } = await supabase
      .from('wishlists')
      .select('user_id')
      .eq('listing_id', listing.id)
      .neq('user_id', listing.seller_id);
    const notifications = [...new Set((saves || []).map((save) => save.user_id))]
      .map((userId) => buildWishlistPriceDropNotification({
        userId,
        listing: data,
        previousPrice: listing.price,
        nextPrice: data.price
      }));
    if (notifications.length) await supabase.from('notifications').insert(notifications);
  }

  ok(res, data);
}));

router.put('/:id/delist', authGuard, asyncHandler(async (req, res) => {
  const { data: listing } = await supabase.from('listings').select('seller_id, status').eq('id', req.params.id).maybeSingle();
  if (!listing) return fail(res, 404, 'Listing not found');
  if (listing.seller_id !== req.user.id) return fail(res, 403, 'Only the seller can delist this item');
  if (!canDelistListing(listing.status)) return fail(res, 400, 'Only active listings can be delisted');

  const { data: openSwaps, error: openSwapError } = await supabase
    .from('swaps')
    .select('id, user_a, user_b, status')
    .or(`listing_id_a.eq.${req.params.id},listing_id_b.eq.${req.params.id}`)
    .in('status', ['pending', 'matched', 'payment_pending', 'escrow_held', 'disputed']);
  if (openSwapError) return fail(res, 400, 'Could not check swap proposals before delisting');
  if ((openSwaps || []).some((swap) => shouldBlockDelistForSwap(swap.status))) {
    return fail(res, 400, 'Cancel or resolve active swap payments before delisting this item');
  }

  const { data, error } = await supabase
    .from('listings')
    .update({ status: 'delisted', delisted_at: new Date().toISOString() })
    .eq('id', req.params.id)
    .select()
    .single();
  if (error) return fail(res, 400, 'Could not delist item');

  const pendingSwaps = (openSwaps || []).filter((swap) => shouldCancelSwapOnDelist(swap.status));
  if (pendingSwaps.length) {
    await supabase.from('swaps').update({ status: 'cancelled' }).in('id', pendingSwaps.map((swap) => swap.id));
    const notifications = pendingSwaps
      .flatMap((swap) => [swap.user_a, swap.user_b])
      .filter((userId, index, ids) => userId && userId !== req.user.id && ids.indexOf(userId) === index)
      .map((userId) => ({
        user_id: userId,
        type: 'swap_matched',
        title: 'Swap proposal cancelled',
        content: `${data.title} was delisted, so the pending swap proposal was cancelled.`,
        metadata: { listing_id: data.id, cancelled_swap_ids: pendingSwaps.map((swap) => swap.id) }
      }));
    if (notifications.length) await supabase.from('notifications').insert(notifications);
  }

  ok(res, data);
}));

router.put('/:id/relist', authGuard, asyncHandler(async (req, res) => {
  const { data: listing } = await supabase.from('listings').select('*').eq('id', req.params.id).maybeSingle();
  if (!listing) return fail(res, 404, 'Listing not found');
  if (listing.seller_id !== req.user.id) return fail(res, 403, 'Only the seller can relist this item');
  if (!canRelistListing(listing.status)) return fail(res, 400, 'Only delisted listings can be relisted');
  if (!Array.isArray(listing.images) || listing.images.length < 3) return fail(res, 400, 'Add at least 3 photos before relisting');

  const availability = validateAvailableFor(listing.available_for);
  if (!availability.ok) return fail(res, 400, availability.message);
  if (requiresRentalPricing(availability.modes) && !hasValidRentalPricing({
    pricePerDay: listing.rental_price_per_day,
    deposit: listing.rental_deposit
  })) {
    return fail(res, 400, 'Rental price and deposit are required before relisting');
  }

  const { data, error } = await supabase
    .from('listings')
    .update({ status: 'active', delisted_at: null, available_for: availability.modes })
    .eq('id', req.params.id)
    .select()
    .single();
  if (error) return fail(res, 400, 'Could not relist item');
  ok(res, data);
}));

router.delete('/:id', authGuard, asyncHandler(async (req, res) => {
  const { data: listing } = await supabase.from('listings').select('*').eq('id', req.params.id).maybeSingle();
  if (!listing) return fail(res, 404, 'Listing not found');
  if (listing.seller_id !== req.user.id) return fail(res, 403, 'Only the seller can delete this listing');
  if (!canRemoveListing(listing.status)) return fail(res, 400, 'Cannot remove a locked listing');

  await supabase.from('listings').delete().eq('id', req.params.id);
  ok(res, { deleted: true });
}));

router.get('/:id/price-suggestion', authGuard, asyncHandler(async (req, res) => {
  const { data: listing } = await supabase.from('listings').select('category, condition, price').eq('id', req.params.id).maybeSingle();
  if (!listing) return fail(res, 404, 'Listing not found');

  ok(res, buildPriceSuggestion({
    category: listing.category,
    condition: listing.condition,
    prices: await loadComparableSoldPrices(listing.category, listing.condition),
    currentPrice: listing.price
  }));
}));

export default router;
