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

-- Section access: each Mon Ami user has None / View / Edit per section in data->'access'.
-- Admins can do everything, and only Admins can delete.
-- Which sections may write each table. Leasing & Sales also updates properties, units and
-- tenants (assigning brokers, listing a property, adding a tenant from a space).
create or replace function public.table_sections(t text) returns text[]
language sql immutable as $$
  select case
    when t in ('listings','leasingActivity','files') then array['leasing']
    when t = 'collectionsActivity'                    then array['collections']
    when t = 'funds'                                  then array['funds']
    when t = 'entities'                               then array['entities']
    when t in ('properties','units')                  then array['properties','leasing']
    when t = 'tenants'                                then array['tenants','leasing']
    when t in ('knowledge','knowledgeMenus')          then array['knowledge']
    else array[]::text[]
  end
$$;

-- Does the signed-in user have Edit on any of these sections?
create or replace function public.can_edit(sections text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.records u
    where u.table_name = 'users'
      and lower(u.data->>'email') = lower(auth.email())
      and exists (select 1 from unnest(sections) s where u.data->'access'->>s = 'edit')
  )
$$;

-- Edit means add and change, never delete: insert and update policies only.
drop policy if exists "members write activity" on public.records;
drop policy if exists "section editors add" on public.records;
create policy "section editors add" on public.records for insert to authenticated
  with check (public.can_edit(public.table_sections(table_name)));
drop policy if exists "section editors change" on public.records;
create policy "section editors change" on public.records for update to authenticated
  using (public.can_edit(public.table_sections(table_name)))
  with check (public.can_edit(public.table_sections(table_name)));

-- Admins: everything, including deletes, uploads, users and financials.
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
  with check (bucket_id = 'collateral' and (public.is_admin() or public.can_edit(array['leasing','knowledge'])));

-- Last sign-in times for the Mon Ami Users screen (Admins only).
create or replace function public.user_sign_ins()
returns table (email text, last_sign_in_at timestamptz, email_confirmed_at timestamptz)
language sql stable security definer set search_path = public, auth as $$
  select u.email::text, u.last_sign_in_at, u.email_confirmed_at
  from auth.users u
  where public.is_admin()
$$;
revoke all on function public.user_sign_ins() from public, anon;
grant execute on function public.user_sign_ins() to authenticated;
