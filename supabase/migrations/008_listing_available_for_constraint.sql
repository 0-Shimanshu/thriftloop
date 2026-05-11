update public.listings
set available_for = array['buy']::text[]
where coalesce(array_length(available_for, 1), 0) = 0
   or not (available_for <@ array['buy', 'swap', 'rental']::text[]);

alter table public.listings
  drop constraint if exists listings_available_for_modes_check;

alter table public.listings
  add constraint listings_available_for_modes_check
  check (
    coalesce(array_length(available_for, 1), 0) >= 1
    and available_for <@ array['buy', 'swap', 'rental']::text[]
  );
