-- Mon Ami ERP: Balance Sheet, Income Statement and month-by-month (Trailing 12) tables
-- behind the Financials tab of each property.
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
-- Safe to run again: it never removes data. Run supabase/schema.sql first on a new project.

-- One row per property, month and Yardi account. property_id is the property's id in the
-- app; period is 'YYYY-MM'; line_type keeps Yardi's layout (section headers, accounts, totals).
create table if not exists public.property_balance_sheet (
  property_id text not null,
  period      text not null check (period ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  account     text not null,
  name        text not null,
  line_type   text not null check (line_type in ('header','line','total')),
  amount      numeric(16,2),
  book        text,
  source      text,
  updated_at  timestamptz not null default now(),
  updated_by  text default auth.email(),
  primary key (property_id, period, account)
);

create table if not exists public.property_income_statement (
  property_id text not null,
  period      text not null check (period ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  account     text not null,
  name        text not null,
  line_type   text not null check (line_type in ('header','line','total')),
  month_amount numeric(16,2),
  month_pct    numeric(12,2),
  ytd_amount   numeric(16,2),
  ytd_pct      numeric(12,2),
  book        text,
  source      text,
  updated_at  timestamptz not null default now(),
  updated_by  text default auth.email(),
  primary key (property_id, period, account)
);

-- Every month ever loaded stays here; the app shows the latest 12 by default.
create table if not exists public.property_monthly_statement (
  property_id text not null,
  period      text not null check (period ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  account     text not null,
  name        text not null,
  line_type   text not null check (line_type in ('header','line','total')),
  amount      numeric(16,2),
  book        text,
  source      text,
  updated_at  timestamptz not null default now(),
  updated_by  text default auth.email(),
  primary key (property_id, period, account)
);

-- Can the signed-in user see any of these sections (View or Edit, or an Admin)?
create or replace function public.can_view(sections text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from public.records u
    where u.table_name = 'users'
      and lower(u.data->>'email') = lower(auth.email())
      and exists (select 1 from unnest(sections) s where u.data->'access'->>s in ('view','edit'))
  )
$$;

-- Users who can see Properties, Entities or Funds read the statements (entity and fund financials add up
-- the properties); only Admins load or remove them.
do $$
declare t text;
begin
  foreach t in array array['property_balance_sheet','property_income_statement','property_monthly_statement'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists "property viewers read" on public.%I', t);
    execute format('create policy "property viewers read" on public.%I for select to authenticated using ((select public.can_view(array[''properties'',''entities'',''funds''])))', t);
    execute format('drop policy if exists "admins write" on public.%I', t);
    execute format('create policy "admins write" on public.%I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
  end loop;
end $$;

-- Saves one upload in a single transaction. Only the months in the upload are replaced;
-- every other month on file is left alone. Row-level security above still applies.
create or replace function public.save_property_statements(
  p_property_id text, p_book text, p_source text,
  p_balance jsonb default '[]', p_income jsonb default '[]', p_monthly jsonb default '[]'
) returns void language plpgsql security invoker set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only Admins can load financial statements'; end if;
  if coalesce(p_property_id, '') = '' then raise exception 'No property given'; end if;

  delete from property_balance_sheet where property_id = p_property_id
    and period in (select distinct r->>'period' from jsonb_array_elements(p_balance) r);
  insert into property_balance_sheet (property_id, period, account, name, line_type, amount, book, source)
  select p_property_id, r.period, r.account, r.name, r.line_type, r.amount, p_book, p_source
  from jsonb_to_recordset(p_balance) as r(period text, account text, name text, line_type text, amount numeric);

  delete from property_income_statement where property_id = p_property_id
    and period in (select distinct r->>'period' from jsonb_array_elements(p_income) r);
  insert into property_income_statement (property_id, period, account, name, line_type, month_amount, month_pct, ytd_amount, ytd_pct, book, source)
  select p_property_id, r.period, r.account, r.name, r.line_type, r.month_amount, r.month_pct, r.ytd_amount, r.ytd_pct, p_book, p_source
  from jsonb_to_recordset(p_income) as r(period text, account text, name text, line_type text, month_amount numeric, month_pct numeric, ytd_amount numeric, ytd_pct numeric);

  delete from property_monthly_statement where property_id = p_property_id
    and period in (select distinct r->>'period' from jsonb_array_elements(p_monthly) r);
  insert into property_monthly_statement (property_id, period, account, name, line_type, amount, book, source)
  select p_property_id, r.period, r.account, r.name, r.line_type, r.amount, p_book, p_source
  from jsonb_to_recordset(p_monthly) as r(period text, account text, name text, line_type text, amount numeric);
end $$;
revoke all on function public.save_property_statements(text,text,text,jsonb,jsonb,jsonb) from public, anon;
grant execute on function public.save_property_statements(text,text,text,jsonb,jsonb,jsonb) to authenticated;

-- Make the new tables visible to the app right away.
notify pgrst, 'reload schema';
