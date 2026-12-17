-- Mon Ami ERP: Supabase schema
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
-- Every app database (funds, entities, properties, units, tenants, users, listings,
-- leasing activity, collections activity, financials, AR) is stored as JSON rows in
-- one table, keyed by table name and record id.

create table if not exists public.records (
  table_name  text        not null,
  id          text        not null,
  data        jsonb       not null,
  updated_at  timestamptz not null default now(),
  updated_by  text        default auth.email(),
  primary key (table_name, id)
);
create index if not exists records_table_idx on public.records (table_name);

alter table public.records enable row level security;

-- Newer Supabase projects don't expose new tables automatically. Signed-in users get
-- table access here; the row-level security policies below decide which rows.
grant select, insert, update, delete on public.records to authenticated;
revoke all on public.records from anon;

-- Is the signed-in person a Mon Ami user with the Admin role?
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.records
    where table_name = 'users'
      and lower(data->>'email') = lower(auth.email())
      and data->>'role' = 'Admin'
  )
$$;

-- Is the signed-in person listed in Mon Ami Users at all?
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.records
    where table_name = 'users' and lower(data->>'email') = lower(auth.email())
  )
$$;

-- No users yet: the first person to sign in may create themselves as Admin.
create or replace function public.no_users_yet() returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.records where table_name = 'users')
$$;

drop policy if exists "members read" on public.records;
create policy "members read" on public.records for select to authenticated
  using (public.is_member() or public.no_users_yet());

-- Activity logged in the app: any Mon Ami user can add and edit.
drop policy if exists "members write activity" on public.records;
create policy "members write activity" on public.records for all to authenticated
  using (public.is_member() and table_name in ('listings','leasingActivity','collectionsActivity','files','units','tenants','properties'))
  with check (public.is_member() and table_name in ('listings','leasingActivity','collectionsActivity','files','units','tenants','properties'));

-- Everything else (uploads, users, funds, entities, financials, AR): admins only.
drop policy if exists "admins write all" on public.records;
create policy "admins write all" on public.records for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "bootstrap first admin" on public.records;
create policy "bootstrap first admin" on public.records for insert to authenticated
  with check (public.no_users_yet() and table_name = 'users' and data->>'role' = 'Admin');

-- Live updates so everyone sees new activity without reloading.
do $$ begin
  alter publication supabase_realtime add table public.records;
exception when duplicate_object then null; end $$;

-- Marketing collateral files.
insert into storage.buckets (id, name, public) values ('collateral', 'collateral', false)
  on conflict (id) do nothing;
drop policy if exists "members read collateral" on storage.objects;
create policy "members read collateral" on storage.objects for select to authenticated
  using (bucket_id = 'collateral' and public.is_member());
drop policy if exists "members upload collateral" on storage.objects;
create policy "members upload collateral" on storage.objects for insert to authenticated
  with check (bucket_id = 'collateral' and public.is_member());
