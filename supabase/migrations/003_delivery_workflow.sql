alter table public.transactions
  add column if not exists delivery_address jsonb not null default '{}';

alter table public.notifications drop constraint if exists notifications_type_check;

alter table public.notifications
  add constraint notifications_type_check check (
    type in (
      'wishlist_match',
      'meetup_reminder',
      'meetup_grace_start',
      'dispute_update',
      'offer_received',
      'offer_accepted',
      'offer_declined',
      'rental_return_due',
      'swap_matched',
      'escrow_released',
      'listing_sold',
      'delivery_update'
    )
  );
