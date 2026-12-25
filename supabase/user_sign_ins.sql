-- Mon Ami ERP: last sign-in times for the Mon Ami Users screen (Admins only).
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run. Safe to run again.
create or replace function public.user_sign_ins()
returns table (email text, last_sign_in_at timestamptz, email_confirmed_at timestamptz)
language sql stable security definer set search_path = public, auth as $$
  select u.email::text, u.last_sign_in_at, u.email_confirmed_at
  from auth.users u
  where public.is_admin()
$$;
revoke all on function public.user_sign_ins() from public, anon;
grant execute on function public.user_sign_ins() to authenticated;
