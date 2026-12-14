-- Use this ONLY if you created your own login in Supabase BEFORE running the main
-- database file, and the app now says "No access yet" when you sign in.
-- 1. Replace the email below with your own login email.
-- 2. Paste into Supabase → SQL Editor → New query, and click Run.

insert into public.profiles (id, full_name, email, role, active)
select id, split_part(email, '@', 1), email, 'owner', true
  from auth.users
 where lower(email) = lower('your-email@example.com')
on conflict (id) do update set role = 'owner', active = true;

-- Should show your email with role "owner" and active "true":
select email, role, active from public.profiles where role = 'owner';
