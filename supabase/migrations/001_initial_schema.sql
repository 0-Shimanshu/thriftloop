create extension if not exists "pgcrypto";
create schema if not exists private;

create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  name text not null,
  avatar_url text,
  locality text,
  bio text,
  trust_score numeric not null default 0 check (trust_score >= 0 and trust_score <= 5),
  total_sales integer not null default 0,
  total_swaps integer not null default 0,
  total_rentals integer not null default 0,
  disputes_filed integer not null default 0,
  disputes_against integer not null default 0,
  verified boolean not null default false,
  role text not null default 'user' check (role in ('user', 'admin')),
  style_prefs jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists public.user_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  storage_path text not null,
  signed_url text,
  label text not null default 'My Photo',
  created_at timestamptz not null default now()
);

create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  description text,
  category text not null check (category in ('tops', 'bottoms', 'dress', 'outerwear', 'footwear', 'accessories')),
  size text not null check (size in ('XS', 'S', 'M', 'L', 'XL', 'XXL', 'One Size', 'Custom')),
  condition text not null check (condition in ('A', 'B', 'C', 'D')),
  condition_suggestion text check (condition_suggestion in ('A', 'B', 'C', 'D')),
  gender_target text not null default 'unisex' check (gender_target in ('men', 'women', 'unisex')),
  price numeric not null check (price > 0),
  available_for text[] not null default '{buy}',
  images text[] not null,
  image_paths text[] not null default '{}',
  tags text[] not null default '{}',
  locality text,
  status text not null default 'active' check (status in ('active', 'reserved', 'sold', 'delisted', 'rented')),
  views integer not null default 0,
  saves integer not null default 0,
  rental_price_per_day numeric,
  rental_deposit numeric,
  reserved_for uuid references public.users(id),
  reserved_until timestamptz,
  flash_sale_end timestamptz,
  flash_sale_price numeric,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  delisted_at timestamptz,
  constraint listings_min_images check (array_length(images, 1) >= 3)
);

create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  buyer_id uuid not null references public.users(id),
  seller_id uuid not null references public.users(id),
  amount numeric not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending', 'countered', 'accepted', 'declined', 'expired')),
  counter_amount numeric,
  expires_at timestamptz not null default (now() + interval '48 hours'),
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references public.users(id),
  seller_id uuid not null references public.users(id),
  listing_id uuid not null references public.listings(id),
  offer_id uuid references public.offers(id) on delete set null,
  type text not null check (type in ('buy', 'swap', 'rental')),
  status text not null default 'pending'
    check (status in ('pending', 'payment_created', 'escrow_held', 'handoff_confirmed', 'return_window_open', 'completed', 'disputed', 'cancelled', 'refunded')),
  amount numeric not null check (amount >= 0),
  escrow_status text not null default 'pending'
    check (escrow_status in ('pending', 'held', 'release_pending', 'released', 'refunded', 'partial_release')),
  delivery_type text not null default 'meetup' check (delivery_type in ('meetup', 'delivery')),
  razorpay_order_id text,
  razorpay_payment_id text,
  return_window_end timestamptz,
  delivery_awb text,
  delivery_status text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists public.swaps (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid references public.transactions(id) on delete set null,
  listing_id_a uuid not null references public.listings(id),
  listing_id_b uuid not null references public.listings(id),
  user_a uuid not null references public.users(id),
  user_b uuid not null references public.users(id),
  value_a numeric not null,
  value_b numeric not null,
  gap_payment numeric not null default 0,
  gap_payer uuid references public.users(id),
  deposit_a numeric not null default 0,
  deposit_b numeric not null default 0,
  status text not null default 'pending' check (status in ('pending', 'matched', 'payment_pending', 'escrow_held', 'completed', 'disputed', 'cancelled')),
  created_at timestamptz not null default now()
);

create table if not exists public.swap_payments (
  id uuid primary key default gen_random_uuid(),
  swap_id uuid not null references public.swaps(id) on delete cascade,
  user_id uuid not null references public.users(id),
  amount_due numeric not null,
  amount_paid numeric not null default 0,
  razorpay_order_id text,
  razorpay_payment_id text,
  status text not null default 'pending' check (status in ('pending', 'paid', 'refunded')),
  created_at timestamptz not null default now(),
  unique (swap_id, user_id)
);

create table if not exists public.rentals (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid references public.transactions(id) on delete cascade,
  listing_id uuid not null references public.listings(id),
  renter_id uuid not null references public.users(id),
  owner_id uuid not null references public.users(id),
  start_date date not null,
  end_date date not null,
  rent_amount numeric not null,
  deposit numeric not null,
  return_status text not null default 'pending' check (return_status in ('pending', 'returned_ok', 'returned_damaged', 'disputed')),
  deposit_released numeric,
  damage_deducted numeric not null default 0,
  return_photos text[] not null default '{}',
  status text not null default 'booked' check (status in ('booked', 'active', 'returned', 'completed', 'disputed', 'cancelled')),
  created_at timestamptz not null default now(),
  constraint rental_dates check (end_date > start_date)
);

create table if not exists public.meetups (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  scheduled_time timestamptz not null,
  location_note text,
  qr_code text unique not null,
  qr_used boolean not null default false,
  grace_timer_start timestamptz,
  status text not null default 'scheduled' check (status in ('scheduled', 'active', 'completed', 'buyer_noshow', 'seller_noshow', 'disputed')),
  noshow_filed_by uuid references public.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.disputes (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.transactions(id),
  type text not null check (type in ('condition_mismatch', 'rental_damage', 'swap_misrepresentation')),
  filed_by uuid not null references public.users(id),
  against uuid not null references public.users(id),
  description text not null,
  evidence_filer text[] not null default '{}',
  evidence_defense text[] not null default '{}',
  listing_photo text,
  listing_photo_timestamp timestamptz,
  complaint_photo_timestamp timestamptz,
  admin_decision text check (admin_decision in ('buyer_wins', 'seller_wins', 'partial_refund', 'no_action')),
  admin_notes text,
  refund_amount numeric,
  status text not null default 'open' check (status in ('open', 'evidence_requested', 'under_review', 'resolved')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  participant_a uuid not null references public.users(id),
  participant_b uuid not null references public.users(id),
  listing_id uuid references public.listings(id),
  last_message text,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  unique (participant_a, participant_b, listing_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.users(id),
  content text not null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.wishlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, listing_id)
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  type text not null check (type in ('wishlist_match', 'meetup_reminder', 'meetup_grace_start', 'dispute_update', 'offer_received', 'offer_accepted', 'offer_declined', 'rental_return_due', 'swap_matched', 'escrow_released', 'listing_sold')),
  title text not null,
  content text not null,
  read boolean not null default false,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists public.tryon_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  user_photo_path text not null,
  result_path text not null,
  result_url text,
  fit_feedback text check (fit_feedback in ('fits_well', 'too_big', 'too_small')),
  created_at timestamptz not null default now()
);

create table if not exists public.vouches (
  id uuid primary key default gen_random_uuid(),
  voucher_id uuid not null references public.users(id),
  vouchee_id uuid not null references public.users(id),
  note text,
  created_at timestamptz not null default now(),
  unique (voucher_id, vouchee_id)
);

create table if not exists public.sustainability_log (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.transactions(id),
  category text not null,
  co2_saved_kg numeric not null,
  water_saved_l numeric not null,
  created_at timestamptz not null default now(),
  unique (transaction_id)
);

create index if not exists idx_listings_search on public.listings using gin (to_tsvector('english', coalesce(title, '') || ' ' || coalesce(description, '')));
create index if not exists idx_listings_seller on public.listings(seller_id);
create index if not exists idx_listings_status_created on public.listings(status, created_at desc);
create index if not exists idx_listings_filters on public.listings(category, size, condition, locality);
create index if not exists idx_listings_price on public.listings(price);
create index if not exists idx_listings_available_for on public.listings using gin(available_for);
create index if not exists idx_transactions_parties on public.transactions(buyer_id, seller_id);
create index if not exists idx_transactions_status on public.transactions(status);
create index if not exists idx_transactions_offer on public.transactions(offer_id);
create index if not exists idx_messages_conversation_created on public.messages(conversation_id, created_at);
create index if not exists idx_notifications_user_read on public.notifications(user_id, read);
create index if not exists idx_disputes_status on public.disputes(status);
create index if not exists idx_rentals_parties on public.rentals(renter_id, owner_id);
create index if not exists idx_swaps_parties on public.swaps(user_a, user_b);
create index if not exists idx_offers_listing_buyer on public.offers(listing_id, buyer_id, status);

create or replace function public.touch_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists listings_touch_updated_at on public.listings;
create trigger listings_touch_updated_at
before update on public.listings
for each row execute function public.touch_updated_at();

create or replace function private.update_listing_saves()
returns trigger as $$
begin
  if tg_op = 'INSERT' then
    update public.listings set saves = saves + 1 where id = new.listing_id;
  elsif tg_op = 'DELETE' then
    update public.listings set saves = greatest(saves - 1, 0) where id = old.listing_id;
  end if;
  return null;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

drop trigger if exists wishlists_update_listing_saves on public.wishlists;
create trigger wishlists_update_listing_saves
after insert or delete on public.wishlists
for each row execute function private.update_listing_saves();

create or replace function private.update_conversation_last_message()
returns trigger as $$
begin
  update public.conversations
  set last_message = new.content, last_message_at = new.created_at
  where id = new.conversation_id;
  return null;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

drop trigger if exists messages_update_conversation on public.messages;
create trigger messages_update_conversation
after insert on public.messages
for each row execute function private.update_conversation_last_message();

create or replace function public.increment_listing_views(listing_id uuid)
returns void as $$
begin
  update public.listings set views = views + 1 where id = listing_id;
end;
$$ language plpgsql;

create or replace function public.release_expired_return_windows()
returns integer as $$
declare
  changed integer;
begin
  with releasable as (
    select t.id, t.buyer_id, t.seller_id, t.listing_id, l.category
    from public.transactions t
    join public.listings l on l.id = t.listing_id
    where t.status = 'return_window_open'
      and t.return_window_end < now()
      and not exists (
        select 1 from public.disputes d
        where d.transaction_id = t.id
          and d.status <> 'resolved'
      )
  ),
  updated as (
    update public.transactions t
    set status = 'completed',
        escrow_status = 'released',
        completed_at = now()
    from releasable r
    where t.id = r.id
    returning r.id, r.buyer_id, r.seller_id, r.listing_id, r.category
  ),
  seller_counts as (
    select seller_id, count(*)::integer as sale_count
    from updated
    group by seller_id
  ),
  updated_sellers as (
    update public.users u
    set total_sales = u.total_sales + seller_counts.sale_count,
        trust_score = least(5, round((u.trust_score + (seller_counts.sale_count * 0.05))::numeric, 2))
    from seller_counts
    where u.id = seller_counts.seller_id
    returning u.id
  ),
  inserted_notifications as (
    insert into public.notifications (user_id, type, title, content, metadata)
    select party.user_id,
           'escrow_released',
           'Escrow released',
           party.content,
           jsonb_build_object('transaction_id', party.transaction_id, 'listing_id', party.listing_id)
    from (
      select buyer_id as user_id, id as transaction_id, listing_id,
             'Your return window ended and escrow was released to the seller.' as content
      from updated
      union all
      select seller_id as user_id, id as transaction_id, listing_id,
             'Escrow was released for a completed sale.' as content
      from updated
    ) party
    returning id
  ),
  inserted_impact as (
    insert into public.sustainability_log (transaction_id, category, co2_saved_kg, water_saved_l)
    select updated.id,
           updated.category,
           case updated.category
             when 'tops' then 2.1
             when 'bottoms' then 3.8
             when 'dress' then 3.2
             when 'outerwear' then 5.5
             when 'footwear' then 2.8
             when 'accessories' then 0.5
             else 2.1
           end,
           case updated.category
             when 'tops' then 2700
             when 'bottoms' then 7000
             when 'dress' then 5000
             when 'outerwear' then 4000
             when 'footwear' then 1500
             when 'accessories' then 300
             else 2700
           end
    from updated
    on conflict (transaction_id) do nothing
    returning id
  )
  select count(*)::integer into changed from updated;

  return changed;
end;
$$ language plpgsql;

insert into storage.buckets (id, name, public)
values
  ('listing-images', 'listing-images', true),
  ('user-avatars', 'user-avatars', true),
  ('user-photos', 'user-photos', false),
  ('tryon-results', 'tryon-results', false),
  ('dispute-evidence', 'dispute-evidence', false)
on conflict (id) do update set public = excluded.public;

grant usage on schema public to anon, authenticated, service_role;
grant select on all tables in schema public to anon, authenticated, service_role;
grant insert, update, delete on all tables in schema public to authenticated, service_role;
grant execute on function public.increment_listing_views(uuid) to service_role;

create policy "public reads public marketplace media" on storage.objects
for select to anon, authenticated
using (bucket_id in ('listing-images', 'user-avatars'));

create policy "users read own private media" on storage.objects
for select to authenticated
using (
  owner_id = (select auth.uid()::text)
  or (bucket_id = 'user-photos' and (storage.foldername(name))[1] = 'tryon' and (storage.foldername(name))[2] = (select auth.uid()::text))
  or (bucket_id = 'tryon-results' and (storage.foldername(name))[1] = 'results' and (storage.foldername(name))[2] = (select auth.uid()::text))
  or (bucket_id = 'dispute-evidence' and (storage.foldername(name))[1] = 'evidence' and (storage.foldername(name))[2] = (select auth.uid()::text))
);

create policy "users upload own media" on storage.objects
for insert to authenticated
with check (
  (bucket_id = 'user-avatars' and (storage.foldername(name))[1] = (select auth.uid()::text))
  or (bucket_id = 'listing-images' and (storage.foldername(name))[1] = 'listings' and (storage.foldername(name))[2] = (select auth.uid()::text))
  or (bucket_id = 'user-photos' and (storage.foldername(name))[1] = 'tryon' and (storage.foldername(name))[2] = (select auth.uid()::text))
  or (bucket_id = 'tryon-results' and (storage.foldername(name))[1] = 'results' and (storage.foldername(name))[2] = (select auth.uid()::text))
  or (bucket_id = 'dispute-evidence' and (storage.foldername(name))[1] = 'evidence' and (storage.foldername(name))[2] = (select auth.uid()::text))
);

create policy "users update own media" on storage.objects
for update to authenticated
using (
  owner_id = (select auth.uid()::text)
  or (bucket_id = 'user-avatars' and (storage.foldername(name))[1] = (select auth.uid()::text))
  or (bucket_id = 'listing-images' and (storage.foldername(name))[1] = 'listings' and (storage.foldername(name))[2] = (select auth.uid()::text))
  or (bucket_id = 'user-photos' and (storage.foldername(name))[1] = 'tryon' and (storage.foldername(name))[2] = (select auth.uid()::text))
  or (bucket_id = 'tryon-results' and (storage.foldername(name))[1] = 'results' and (storage.foldername(name))[2] = (select auth.uid()::text))
  or (bucket_id = 'dispute-evidence' and (storage.foldername(name))[1] = 'evidence' and (storage.foldername(name))[2] = (select auth.uid()::text))
)
with check (
  owner_id = (select auth.uid()::text)
  or (bucket_id = 'user-avatars' and (storage.foldername(name))[1] = (select auth.uid()::text))
  or (bucket_id = 'listing-images' and (storage.foldername(name))[1] = 'listings' and (storage.foldername(name))[2] = (select auth.uid()::text))
  or (bucket_id = 'user-photos' and (storage.foldername(name))[1] = 'tryon' and (storage.foldername(name))[2] = (select auth.uid()::text))
  or (bucket_id = 'tryon-results' and (storage.foldername(name))[1] = 'results' and (storage.foldername(name))[2] = (select auth.uid()::text))
  or (bucket_id = 'dispute-evidence' and (storage.foldername(name))[1] = 'evidence' and (storage.foldername(name))[2] = (select auth.uid()::text))
);

create policy "users delete own media" on storage.objects
for delete to authenticated
using (
  owner_id = (select auth.uid()::text)
  or (bucket_id = 'user-avatars' and (storage.foldername(name))[1] = (select auth.uid()::text))
  or (bucket_id = 'listing-images' and (storage.foldername(name))[1] = 'listings' and (storage.foldername(name))[2] = (select auth.uid()::text))
  or (bucket_id = 'user-photos' and (storage.foldername(name))[1] = 'tryon' and (storage.foldername(name))[2] = (select auth.uid()::text))
  or (bucket_id = 'tryon-results' and (storage.foldername(name))[1] = 'results' and (storage.foldername(name))[2] = (select auth.uid()::text))
  or (bucket_id = 'dispute-evidence' and (storage.foldername(name))[1] = 'evidence' and (storage.foldername(name))[2] = (select auth.uid()::text))
);

alter table public.users enable row level security;
alter table public.user_photos enable row level security;
alter table public.listings enable row level security;
alter table public.transactions enable row level security;
alter table public.swaps enable row level security;
alter table public.swap_payments enable row level security;
alter table public.rentals enable row level security;
alter table public.meetups enable row level security;
alter table public.disputes enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.wishlists enable row level security;
alter table public.notifications enable row level security;
alter table public.offers enable row level security;
alter table public.tryon_results enable row level security;
alter table public.vouches enable row level security;
alter table public.sustainability_log enable row level security;

create policy "profiles are readable" on public.users for select using (true);
create policy "users update own profile" on public.users for update using (auth.uid() = id);

create policy "listing read public" on public.listings for select using (true);
create policy "seller inserts listing" on public.listings for insert with check (auth.uid() = seller_id);
create policy "seller updates listing" on public.listings for update using (auth.uid() = seller_id);
create policy "seller deletes listing" on public.listings for delete using (auth.uid() = seller_id);

create policy "own user photos" on public.user_photos for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "transaction parties read" on public.transactions for select using (auth.uid() = buyer_id or auth.uid() = seller_id);
create policy "buyer inserts transaction" on public.transactions for insert with check (auth.uid() = buyer_id);
create policy "swap parties read" on public.swaps for select using (auth.uid() = user_a or auth.uid() = user_b);
create policy "swap parties payments read" on public.swap_payments for select using (auth.uid() = user_id);
create policy "rental parties read" on public.rentals for select using (auth.uid() = renter_id or auth.uid() = owner_id);
create policy "meetup parties read" on public.meetups for select using (
  exists (
    select 1 from public.transactions t
    where t.id = transaction_id and (t.buyer_id = auth.uid() or t.seller_id = auth.uid())
  )
);
create policy "dispute parties read" on public.disputes for select using (auth.uid() = filed_by or auth.uid() = against);
create policy "conversation participants read" on public.conversations for select using (auth.uid() = participant_a or auth.uid() = participant_b);
create policy "conversation participants insert" on public.conversations for insert with check (auth.uid() = participant_a or auth.uid() = participant_b);
create policy "message participants read" on public.messages for select using (
  exists (
    select 1 from public.conversations c
    where c.id = conversation_id and (c.participant_a = auth.uid() or c.participant_b = auth.uid())
  )
);
create policy "sender inserts messages" on public.messages for insert with check (
  auth.uid() = sender_id
  and exists (
    select 1 from public.conversations c
    where c.id = conversation_id and (c.participant_a = auth.uid() or c.participant_b = auth.uid())
  )
);
create policy "wishlist owner all" on public.wishlists for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "notification owner read" on public.notifications for select using (auth.uid() = user_id);
create policy "notification owner update" on public.notifications for update using (auth.uid() = user_id);
create policy "offer parties read" on public.offers for select using (auth.uid() = buyer_id or auth.uid() = seller_id);
create policy "buyer inserts offers" on public.offers for insert with check (auth.uid() = buyer_id);
create policy "offer parties update" on public.offers for update using (auth.uid() = buyer_id or auth.uid() = seller_id);
create policy "tryon owner read" on public.tryon_results for select using (auth.uid() = user_id);
create policy "vouches public read" on public.vouches for select using (true);
create policy "voucher inserts own vouch" on public.vouches for insert with check (auth.uid() = voucher_id);
create policy "sustainability owner read" on public.sustainability_log for select using (
  exists (
    select 1 from public.transactions t
    where t.id = transaction_id and (t.buyer_id = auth.uid() or t.seller_id = auth.uid())
  )
);

create policy "admin reads disputes" on public.disputes for select using (exists (select 1 from public.users u where u.id = auth.uid() and u.role = 'admin'));
create policy "admin reads transactions" on public.transactions for select using (exists (select 1 from public.users u where u.id = auth.uid() and u.role = 'admin'));
create policy "admin reads meetups" on public.meetups for select using (exists (select 1 from public.users u where u.id = auth.uid() and u.role = 'admin'));

revoke execute on function public.release_expired_return_windows() from anon, authenticated;
grant execute on function public.release_expired_return_windows() to service_role;
