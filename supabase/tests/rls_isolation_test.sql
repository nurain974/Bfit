-- RLS Isolation Test (run manually in Supabase SQL Editor inside a transaction).
-- Goal: prove that User A CANNOT read or update User B's rows.
-- Everything is rolled back at the end so no test data stays in your database.

begin;

-- Insert two fake test users directly into auth.users
insert into auth.users (id, email)
values
  ('11111111-1111-1111-1111-111111111111', 'user-a@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'user-b@test.local')
on conflict (id) do nothing;

-- Pretend we are User A
set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';

-- User A should see EXACTLY 1 row (their own profile), never User B's.
select id, name from public.profiles;

-- Trying to update User B's profile should affect 0 rows.
update public.profiles
set name = 'Hacked'
where id = '22222222-2222-2222-2222-222222222222';

-- Verify User A still only sees their own notification settings.
select user_id from public.notification_settings;

-- Insert a daily log for User B (as superuser? done before switching role in real test)
-- Trying to read User B's daily logs should return 0 rows.
select id, date, user_id from public.daily_logs
where user_id = '22222222-2222-2222-2222-222222222222';

rollback;
