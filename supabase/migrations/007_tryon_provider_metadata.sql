alter table public.tryon_results
  add column if not exists provider text not null default 'mock',
  add column if not exists is_mock boolean not null default true;
