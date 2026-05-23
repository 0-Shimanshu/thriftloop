import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '..', '.env') });
dotenv.config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false }
});

const password = process.env.SEED_PASSWORD || 'Password123!';
const categories = ['tops', 'bottoms', 'dress', 'outerwear', 'footwear', 'accessories'];
const sizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'One Size'];
const conditions = ['A', 'B', 'C', 'D'];
const localities = ['Indore', 'Mumbai', 'Delhi', 'Pune', 'Bangalore', 'Hyderabad', 'Jaipur', 'Ahmedabad'];
const modes = [['buy'], ['buy', 'swap'], ['buy', 'rental'], ['buy', 'swap', 'rental'], ['swap']];
const fallbackGenderTargets = ['women', 'men', 'unisex'];
const imageBank = [
  'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=900&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=900&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=900&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?w=900&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1496747611176-843222e1e57c?w=900&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=900&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=900&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1520975661595-6453be3f7070?w=900&auto=format&fit=crop'
];
const names = [
  'Aarav', 'Priya', 'Rohan', 'Ananya', 'Vikram', 'Sneha', 'Arjun', 'Kavya', 'Rahul', 'Divya',
  'Ishaan', 'Pooja', 'Karan', 'Nisha', 'Dev', 'Meera', 'Aditya', 'Riya', 'Siddharth', 'Sanya',
  'Nikhil', 'Tara', 'Varun', 'Mira', 'Kabir', 'Zara', 'Harsh', 'Aisha', 'Manav', 'Simran',
  'Yash', 'Natasha', 'Samar', 'Kritika', 'Raj', 'Shruti', 'Ankur', 'Prerna', 'Shiv', 'Muskan',
  'Aman', 'Pallavi', 'Vivek', 'Jyoti', 'Mohit', 'Shweta', 'Gaurav', 'Nandini', 'Sumit', 'Radha'
];

const titleMap = {
  tops: ['Vintage denim shirt', 'Floral cotton kurti', 'Striped linen shirt', 'Oversized graphic tee'],
  bottoms: ['High waist jeans', 'Pleated midi skirt', 'Linen trouser', 'Cargo joggers'],
  dress: ['Wrap dress', 'Satin slip dress', 'Boho maxi dress', 'Casual shirt dress'],
  outerwear: ['Cropped denim jacket', 'Wool blazer', 'Light trench coat', 'Bomber jacket'],
  footwear: ['Canvas sneakers', 'Chelsea boots', 'Block heel sandals', 'Leather loafers'],
  accessories: ['Woven tote bag', 'Silk scarf', 'Vintage belt', 'Beaded necklace']
};

const rand = (items) => items[Math.floor(Math.random() * items.length)];
const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const sampleImages = (offset = 0) => [0, 1, 2].map((item) => imageBank[(offset + item) % imageBank.length]);
const inferGenderTarget = ({ title = '', category = '', index = 0 }) => {
  const text = `${title} ${category}`.toLowerCase();
  if (/(dress|skirt|kurti|heel|sandal|necklace)/.test(text)) return 'women';
  if (/(trouser|jogger|loafer|blazer|cargo)/.test(text)) return 'men';
  return fallbackGenderTargets[index % fallbackGenderTargets.length];
};

const existingAuthUsers = async () => {
  const { data, error } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw error;
  return new Map((data.users || []).map((user) => [user.email, user]));
};

const seedUsers = async () => {
  const existing = await existingAuthUsers();
  const profiles = [];
  for (let index = 0; index < names.length; index += 1) {
    const name = names[index];
    const email = index === 0 ? 'admin@thriftloop.test' : `${name.toLowerCase()}${index}@thriftloop.test`;
    let authUser = existing.get(email);
    if (!authUser) {
      const { data, error } = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true
      });
      if (error) throw error;
      authUser = data.user;
    } else if (email.endsWith('@thriftloop.test')) {
      const { data, error } = await supabase.auth.admin.updateUserById(authUser.id, {
        password,
        email_confirm: true
      });
      if (error) throw error;
      authUser = data.user;
    }
    profiles.push({
      id: authUser.id,
      email,
      name: `${name} ${index % 2 ? 'Mehra' : 'Sharma'}`,
      locality: localities[index % localities.length],
      bio: 'Pre-loved wardrobe curator on ThriftLoop.',
      trust_score: Number((2.5 + (index % 25) / 10).toFixed(1)),
      total_sales: index % 17,
      total_swaps: index % 9,
      total_rentals: index % 6,
      verified: index % 3 === 0,
      role: index === 0 ? 'admin' : 'user',
      style_prefs: { categories: [categories[index % categories.length]], sizes: [sizes[index % sizes.length]] }
    });
  }
  const { error } = await supabase.from('users').upsert(profiles, { onConflict: 'id' });
  if (error) throw error;
  return profiles;
};

const seedListings = async (users) => {
  const { count } = await supabase.from('listings').select('*', { count: 'exact', head: true });
  if (count && count >= 100) {
    const { data } = await supabase.from('listings').select('*').limit(220);
    return data || [];
  }

  const sellers = users.filter((user) => user.role !== 'admin');
  const listings = Array.from({ length: 200 }, (_, index) => {
    const category = categories[index % categories.length];
    const availableFor = modes[index % modes.length];
    const price = randInt(250, 4800);
    const title = rand(titleMap[category]);
    return {
      seller_id: sellers[index % sellers.length].id,
      title,
      description: `Clean ${category} piece with documented front, back, and detail photos. Condition grade ${conditions[index % conditions.length]}.`,
      category,
      size: sizes[index % sizes.length],
      condition: conditions[index % conditions.length],
      condition_suggestion: conditions[index % conditions.length],
      gender_target: inferGenderTarget({ title, category, index }),
      price,
      available_for: availableFor,
      images: sampleImages(index),
      image_paths: [],
      tags: [category, rand(['vintage', 'cotton', 'formal', 'streetwear', 'minimal'])],
      locality: localities[index % localities.length],
      status: index % 8 === 0 ? 'sold' : index % 19 === 0 ? 'delisted' : 'active',
      views: randInt(5, 500),
      saves: randInt(0, 90),
      rental_price_per_day: availableFor.includes('rental') ? Math.max(60, Math.round(price * 0.08)) : null,
      rental_deposit: availableFor.includes('rental') ? Math.round(price * 0.35) : null,
      created_at: new Date(Date.now() - randInt(0, 80) * 86400000).toISOString()
    };
  });
  const { data, error } = await supabase.from('listings').insert(listings).select('*');
  if (error) throw error;
  return data || [];
};

const seedTransactions = async (users, listings) => {
  const { count } = await supabase.from('transactions').select('*', { count: 'exact', head: true });
  if (count && count >= 60) {
    const { data } = await supabase.from('transactions').select('*').limit(100);
    return data || [];
  }

  const buyers = users.filter((user) => user.role !== 'admin');
  const sold = listings.filter((listing) => listing.status === 'sold').slice(0, 80);
  const rows = sold.map((listing, index) => {
    const buyer = rand(buyers.filter((user) => user.id !== listing.seller_id));
    const status = ['completed', 'completed', 'return_window_open', 'disputed', 'cancelled'][index % 5];
    return {
      buyer_id: buyer.id,
      seller_id: listing.seller_id,
      listing_id: listing.id,
      type: ['buy', 'buy', 'swap', 'rental'][index % 4],
      status,
      escrow_status: status === 'completed' ? 'released' : status === 'cancelled' ? 'refunded' : status === 'return_window_open' ? 'release_pending' : 'held',
      amount: listing.price,
      delivery_type: index % 3 === 0 ? 'delivery' : 'meetup',
      delivery_address: index % 3 === 0 ? {
        name: buyer.name,
        phone: `99999${String(10000 + index).slice(0, 5)}`,
        email: buyer.email,
        address: `${index + 12} Green Market Road`,
        city: buyer.locality || localities[index % localities.length],
        pincode: '452001'
      } : {},
      return_window_end: status === 'return_window_open' ? new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString() : null,
      completed_at: status === 'completed' ? new Date(Date.now() - randInt(1, 20) * 86400000).toISOString() : null
    };
  });
  const { data, error } = await supabase.from('transactions').insert(rows).select('*');
  if (error) throw error;
  return data || [];
};

const seedSocial = async (users, listings, transactions) => {
  const conversationRows = [];
  for (let index = 0; index < 30; index += 1) {
    const listing = listings[index];
    const participantA = users[(index + 3) % users.length].id;
    if (participantA !== listing.seller_id) {
      conversationRows.push({ participant_a: participantA, participant_b: listing.seller_id, listing_id: listing.id });
    }
  }
  await supabase.from('conversations').upsert(conversationRows, { ignoreDuplicates: true });
  const listingIds = conversationRows.map((row) => row.listing_id);
  const { data: conversations } = listingIds.length
    ? await supabase.from('conversations').select('*').in('listing_id', listingIds)
    : { data: [] };
  const conversationIds = (conversations || []).map((conversation) => conversation.id);
  const { data: existingMessages } = conversationIds.length
    ? await supabase.from('messages').select('conversation_id').in('conversation_id', conversationIds)
    : { data: [] };
  const conversationsWithMessages = new Set((existingMessages || []).map((message) => message.conversation_id));
  const messageRows = (conversations || []).filter((conversation) => !conversationsWithMessages.has(conversation.id)).flatMap((conversation, index) => ([
    { conversation_id: conversation.id, sender_id: conversation.participant_a, content: 'Is this still available?', read: true },
    { conversation_id: conversation.id, sender_id: conversation.participant_b, content: 'Yes, and I can share more detail photos.', read: index % 2 === 0 },
    { conversation_id: conversation.id, sender_id: conversation.participant_a, content: 'Great. Can we do pickup this week?', read: false }
  ]));
  if (messageRows.length) await supabase.from('messages').insert(messageRows);

  const wishlists = listings.slice(20, 120).map((listing, index) => ({ user_id: users[(index + 5) % users.length].id, listing_id: listing.id }));
  await supabase.from('wishlists').upsert(wishlists, { ignoreDuplicates: true });

  const notificationUsers = users.slice(1, 20);
  const { data: existingNotifications } = await supabase
    .from('notifications')
    .select('user_id, title')
    .in('user_id', notificationUsers.map((user) => user.id))
    .in('title', ['Offer received', 'Meetup reminder']);
  const existingNotificationKeys = new Set((existingNotifications || []).map((item) => `${item.user_id}:${item.title}`));
  const notifications = notificationUsers.map((user, index) => ({
    user_id: user.id,
    type: index % 2 ? 'offer_received' : 'meetup_reminder',
    title: index % 2 ? 'Offer received' : 'Meetup reminder',
    content: index % 2 ? 'A buyer made an offer on your listing.' : 'A meetup is scheduled soon.',
    metadata: {}
  })).filter((item) => !existingNotificationKeys.has(`${item.user_id}:${item.title}`));
  if (notifications.length) await supabase.from('notifications').insert(notifications);

  const completed = transactions.filter((txn) => txn.status === 'completed').slice(0, 30);
  const completedIds = completed.map((txn) => txn.id);
  const { data: existingImpact } = completedIds.length
    ? await supabase.from('sustainability_log').select('transaction_id').in('transaction_id', completedIds)
    : { data: [] };
  const existingImpactIds = new Set((existingImpact || []).map((row) => row.transaction_id));
  const impactRows = completed.filter((txn) => !existingImpactIds.has(txn.id)).map((txn, index) => ({
    transaction_id: txn.id,
    category: categories[index % categories.length],
    co2_saved_kg: [2.1, 3.8, 3.2, 5.5, 2.8, 0.5][index % 6],
    water_saved_l: [2700, 7000, 5000, 4000, 1500, 300][index % 6]
  }));
  if (impactRows.length) await supabase.from('sustainability_log').insert(impactRows);
};

const seedSwapsRentalsDisputes = async (users, listings, transactions) => {
  const [{ count: existingSwaps }, { count: existingRentals }, { count: existingDisputes }] = await Promise.all([
    supabase.from('swaps').select('*', { count: 'exact', head: true }),
    supabase.from('rentals').select('*', { count: 'exact', head: true }),
    supabase.from('disputes').select('*', { count: 'exact', head: true })
  ]);

  const activeSwapListings = listings.filter((listing) => listing.available_for?.includes('swap') && listing.status === 'active');
  const swaps = [];
  for (let index = 0; index < Math.min(30, activeSwapListings.length - 1); index += 2) {
    const a = activeSwapListings[index];
    const b = activeSwapListings[index + 1];
    if (a.seller_id === b.seller_id) continue;
    swaps.push({
      listing_id_a: a.id,
      listing_id_b: b.id,
      user_a: a.seller_id,
      user_b: b.seller_id,
      value_a: a.price,
      value_b: b.price,
      gap_payment: Math.abs(Number(a.price) - Number(b.price)),
      gap_payer: Number(a.price) < Number(b.price) ? a.seller_id : b.seller_id,
      deposit_a: Math.round(Number(a.price) * 0.15),
      deposit_b: Math.round(Number(b.price) * 0.15),
      status: ['pending', 'payment_pending', 'escrow_held'][index % 3]
    });
  }
  if (!existingSwaps && swaps.length) await supabase.from('swaps').insert(swaps);

  const rentalListings = listings.filter((listing) => listing.available_for?.includes('rental')).slice(0, 20);
  if (!existingRentals && rentalListings.length) {
    await supabase.from('rentals').insert(rentalListings.map((listing, index) => ({
      listing_id: listing.id,
      renter_id: users[(index + 7) % users.length].id,
      owner_id: listing.seller_id,
      start_date: new Date(Date.now() + index * 86400000).toISOString().slice(0, 10),
      end_date: new Date(Date.now() + (index + 3) * 86400000).toISOString().slice(0, 10),
      rent_amount: Number(listing.rental_price_per_day || 100) * 3,
      deposit: Number(listing.rental_deposit || 500),
      status: ['booked', 'active', 'returned', 'completed'][index % 4],
      return_status: ['pending', 'pending', 'returned_ok', 'returned_damaged'][index % 4]
    })));
  }

  const disputed = transactions.filter((txn) => txn.status === 'disputed').slice(0, 10);
  if (!existingDisputes && disputed.length) {
    await supabase.from('disputes').insert(disputed.map((txn, index) => {
      const listing = listings.find((item) => item.id === txn.listing_id);
      return {
        transaction_id: txn.id,
        type: ['condition_mismatch', 'rental_damage', 'swap_misrepresentation'][index % 3],
        filed_by: txn.buyer_id,
        against: txn.seller_id,
        description: 'Seed dispute with side-by-side evidence for admin review.',
        evidence_filer: sampleImages(index + 1),
        evidence_defense: sampleImages(index + 3),
        listing_photo: listing?.images?.[0],
        listing_photo_timestamp: listing?.created_at,
        complaint_photo_timestamp: new Date().toISOString(),
        status: ['open', 'under_review'][index % 2]
      };
    }));
  }
};

const main = async () => {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required');
  }
  const users = await seedUsers();
  const listings = await seedListings(users);
  const transactions = await seedTransactions(users, listings);
  await seedSocial(users, listings, transactions);
  await seedSwapsRentalsDisputes(users, listings, transactions);
  console.log('Seed complete');
  console.log(`Admin: admin@thriftloop.test / ${password}`);
  console.log(`Demo user: priya1@thriftloop.test / ${password}`);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
