-- Game-panel admins, separate from users."isAdmin".
-- Additive only: one new table, and _game_is_admin (created by
-- 20261218_games.sql) now also checks it. users and every app table are
-- untouched, so being a game admin gives no admin rights in the mobile app.

begin;

create table if not exists public.game_admins (
  user_id  text primary key,          -- users.id (Supabase Auth uid)
  added_at timestamptz not null default now(),
  note     text
);
alter table public.game_admins enable row level security;
revoke all on public.game_admins from public, anon, authenticated;

create or replace function public._game_is_admin(p_uid text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from users where id = p_uid and "isAdmin")
      or exists (select 1 from privileged_accounts where user_id = p_uid)
      or exists (select 1 from game_admins where user_id = p_uid);
$$;

commit;

-- Make an account a game admin (run separately, put the login email in):
--
--   insert into public.game_admins (user_id, note)
--   select id::text, 'web game admin' from auth.users
--   where lower(email) = lower('YOUR_LOGIN_EMAIL')
--   on conflict (user_id) do nothing
--   returning user_id;
--
-- One row back = done. Zero rows = no user with that email.
-- Remove later:  delete from public.game_admins where user_id = '<id>';
