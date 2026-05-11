alter table public.offers add column if not exists accepted_at timestamptz;
alter table public.transactions add column if not exists offer_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'transactions_offer_id_fkey'
  ) then
    alter table public.transactions
      add constraint transactions_offer_id_fkey
      foreign key (offer_id) references public.offers(id) on delete set null;
  end if;
end $$;

with ranked_impact as (
  select id,
         row_number() over (partition by transaction_id order by created_at, id) as row_number
  from public.sustainability_log
)
delete from public.sustainability_log
where id in (
  select id from ranked_impact where row_number > 1
);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'sustainability_log_transaction_id_key'
  ) then
    alter table public.sustainability_log
      add constraint sustainability_log_transaction_id_key unique (transaction_id);
  end if;
end $$;

create index if not exists idx_transactions_offer on public.transactions(offer_id);
create index if not exists idx_offers_listing_buyer on public.offers(listing_id, buyer_id, status);

grant usage on schema public to anon, authenticated, service_role;
grant select on all tables in schema public to anon, authenticated, service_role;
grant insert, update, delete on all tables in schema public to authenticated, service_role;
grant execute on function public.increment_listing_views(uuid) to service_role;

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

drop policy if exists "sender inserts messages" on public.messages;
create policy "sender inserts messages" on public.messages for insert with check (
  auth.uid() = sender_id
  and exists (
    select 1 from public.conversations c
    where c.id = conversation_id and (c.participant_a = auth.uid() or c.participant_b = auth.uid())
  )
);

drop policy if exists "public reads public marketplace media" on storage.objects;
drop policy if exists "users read own private media" on storage.objects;
drop policy if exists "users upload own media" on storage.objects;
drop policy if exists "users update own media" on storage.objects;
drop policy if exists "users delete own media" on storage.objects;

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

revoke execute on function public.release_expired_return_windows() from anon, authenticated;
grant execute on function public.release_expired_return_windows() to service_role;
