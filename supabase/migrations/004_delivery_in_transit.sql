alter table public.transactions drop constraint if exists transactions_status_check;

alter table public.transactions
  add constraint transactions_status_check check (
    status in (
      'pending',
      'payment_created',
      'escrow_held',
      'in_transit',
      'handoff_confirmed',
      'return_window_open',
      'completed',
      'disputed',
      'cancelled',
      'refunded'
    )
  );
