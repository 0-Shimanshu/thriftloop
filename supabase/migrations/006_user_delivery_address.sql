alter table public.users
  add column if not exists delivery_address jsonb not null default '{}'::jsonb;
