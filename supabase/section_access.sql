-- Mon Ami ERP: per-section access (None / View / Edit) for Mon Ami Users.
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
-- Safe to run again. supabase/schema.sql already includes this for new setups.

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

-- Collateral and Knowledge Center attachments: only Leasing & Sales or Knowledge Center editors (and Admins) upload.
drop policy if exists "members upload collateral" on storage.objects;
create policy "members upload collateral" on storage.objects for insert to authenticated
  with check (bucket_id = 'collateral' and (public.is_admin() or public.can_edit(array['leasing','knowledge'])));
