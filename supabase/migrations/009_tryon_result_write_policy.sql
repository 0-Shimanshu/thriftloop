do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'tryon_results'
      and policyname = 'tryon owner insert'
  ) then
    execute 'create policy "tryon owner insert"
      on public.tryon_results
      for insert
      with check (auth.uid() = user_id)';
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'tryon_results'
      and policyname = 'tryon owner update feedback'
  ) then
    execute 'create policy "tryon owner update feedback"
      on public.tryon_results
      for update
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id)';
  end if;
end $$;
