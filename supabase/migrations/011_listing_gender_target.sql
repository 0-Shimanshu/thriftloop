alter table public.listings
  add column if not exists gender_target text not null default 'unisex';

update public.listings
set gender_target = 'unisex'
where gender_target is null
   or gender_target not in ('men', 'women', 'unisex');

alter table public.listings
  alter column gender_target set default 'unisex',
  alter column gender_target set not null;

alter table public.listings
  drop constraint if exists listings_gender_target_check;

alter table public.listings
  add constraint listings_gender_target_check
  check (gender_target in ('men', 'women', 'unisex'));

with listing_text as (
  select
    id,
    lower(concat_ws(' ', title, description, category, array_to_string(tags, ' '))) as text_value
  from public.listings
)
update public.listings as listing
set gender_target = case
  when listing_text.text_value ~ '(dress|skirt|saree|kurti|dupatta|lehenga|blouse|heels?|sandal|jewelry|jewellery|necklace|ladies|women|woman|female)' then 'women'
  when listing_text.text_value ~ '(trouser|loafers?|blazer|cargo|joggers|men|mens|male)' then 'men'
  else 'unisex'
end
from listing_text
where listing.id = listing_text.id
  and listing.gender_target = 'unisex';

create index if not exists idx_listings_gender_target
  on public.listings(gender_target);
