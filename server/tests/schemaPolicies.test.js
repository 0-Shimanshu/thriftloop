import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const migrationsDir = resolve(root, 'supabase', 'migrations');
const combinedSql = readdirSync(migrationsDir)
  .filter((file) => file.endsWith('.sql'))
  .sort()
  .map((file) => readFileSync(resolve(migrationsDir, file), 'utf8'))
  .join('\n');

test('message insert policy requires conversation participation', () => {
  const policy = combinedSql.match(/create policy "sender inserts messages"[\s\S]*?;\n/i)?.[0] || '';
  assert.match(policy, /auth\.uid\(\) = sender_id/);
  assert.match(policy, /from public\.conversations c/);
  assert.match(policy, /participant_a = auth\.uid\(\) or c\.participant_b = auth\.uid\(\)/);
});

test('storage policies cover public and private buckets', () => {
  assert.match(combinedSql, /on storage\.objects/);
  assert.match(combinedSql, /bucket_id in \('listing-images', 'user-avatars'\)/);
  assert.match(combinedSql, /bucket_id = 'user-photos'/);
  assert.match(combinedSql, /bucket_id = 'tryon-results'/);
  assert.match(combinedSql, /bucket_id = 'dispute-evidence'/);
});

test('public schema tables have explicit Data API grants', () => {
  assert.match(combinedSql, /grant usage on schema public to anon, authenticated, service_role/);
  assert.match(combinedSql, /grant select on all tables in schema public to anon, authenticated, service_role/);
  assert.match(combinedSql, /grant insert, update, delete on all tables in schema public to authenticated, service_role/);
});

test('release function performs transaction side effects', () => {
  const fn = combinedSql.match(/create or replace function public\.release_expired_return_windows\(\)[\s\S]*?\$\$ language plpgsql;/i)?.[0] || '';
  assert.match(fn, /status = 'completed'/);
  assert.match(fn, /escrow_status = 'released'/);
  assert.match(fn, /insert into public\.notifications/);
  assert.match(fn, /update public\.users u/);
  assert.match(fn, /insert into public\.sustainability_log/);
  assert.match(combinedSql, /revoke execute on function public\.release_expired_return_windows\(\) from anon, authenticated/);
});

test('transactions can record the accepted offer used at checkout', () => {
  assert.match(combinedSql, /offer_id uuid references public\.offers\(id\) on delete set null/);
  assert.match(combinedSql, /foreign key \(offer_id\) references public\.offers\(id\) on delete set null/);
});

test('delivery workflow stores buyer address and emits delivery notifications', () => {
  assert.match(combinedSql, /delivery_address jsonb not null default '\{\}'/);
  assert.match(combinedSql, /alter table public\.users[\s\S]*delivery_address jsonb not null default '\{\}'::jsonb/);
  assert.match(combinedSql, /'delivery_update'/);
});

test('delivery shipment can move transactions into transit', () => {
  assert.match(combinedSql, /transactions_status_check[\s\S]*'in_transit'/);
});

test('try-on results record provider metadata for demo transparency', () => {
  assert.match(combinedSql, /alter table public\.tryon_results[\s\S]*provider text not null default 'mock'/);
  assert.match(combinedSql, /alter table public\.tryon_results[\s\S]*is_mock boolean not null default true/);
});

test('rental requests support seller approval before payment', () => {
  assert.match(combinedSql, /rentals_status_check[\s\S]*'requested'/);
  assert.match(combinedSql, /rentals_status_check[\s\S]*'approved'/);
  assert.match(combinedSql, /notifications_type_check[\s\S]*'rental_request'/);
  assert.match(combinedSql, /notifications_type_check[\s\S]*'rental_approved'/);
  assert.match(combinedSql, /notifications_type_check[\s\S]*'rental_declined'/);
});
