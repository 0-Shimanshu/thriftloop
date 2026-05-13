alter table public.rentals drop constraint if exists rentals_status_check;

alter table public.rentals
  add constraint rentals_status_check check (
    status in (
      'requested',
      'approved',
      'booked',
      'active',
      'returned',
      'completed',
      'disputed',
      'cancelled',
      'declined'
    )
  );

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
      'rental_request',
      'rental_approved',
      'rental_declined',
      'rental_return_due',
      'swap_matched',
      'escrow_released',
      'listing_sold',
      'delivery_update'
    )
  );
