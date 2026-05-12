alter table public.transactions
  add column if not exists razorpay_refund_id text,
  add column if not exists refunded_amount numeric not null default 0 check (refunded_amount >= 0),
  add column if not exists refund_status text check (refund_status is null or refund_status in ('not_required', 'mocked', 'pending', 'processed', 'failed')),
  add column if not exists refund_metadata jsonb not null default '{}'::jsonb;

alter table public.swap_payments
  add column if not exists razorpay_refund_id text,
  add column if not exists refunded_amount numeric not null default 0 check (refunded_amount >= 0),
  add column if not exists refund_status text check (refund_status is null or refund_status in ('not_required', 'mocked', 'pending', 'processed', 'failed'));
