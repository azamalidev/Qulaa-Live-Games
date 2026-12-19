-- Undoes 20261218_games.sql: removes only what it created.
-- Coin history rows written by games (type game_bet / game_win) and audit log
-- rows (action game_settings_update) are kept, so balances stay explained.
-- Before running, make sure no round is in flight, or its bet is not refunded:
--   select count(*) from public.game_rounds where status = 'flying';

drop function if exists
  public.game_get(text), public.game_start(text, bigint, text, numeric),
  public.game_check(uuid), public.game_cashout(uuid), public.game_my_history(int),
  public.game_create_launch_code(), public.game_redeem_launch_code(text),
  public.game_admin_overview(int), public.game_admin_overview(int, text), public.game_admin_update(text, jsonb),
  public.game_admin_dashboard(int, text),
  public.game_is_admin(),
  public._game_resolve(public.game_rounds), public._game_finish(public.game_rounds, numeric),
  public._game_view(public.game_rounds), public._game_mult(public.game_rounds, timestamptz),
  public._game_crash_point(numeric), public._game_balance(text),
  public._game_is_admin(text), public._game_uid();

drop table if exists public.game_admins;  -- from 20261218_game_admins.sql
drop table if exists public.game_launch_codes;
drop table if exists public.game_rounds;
drop table if exists public.games;

-- from 20261219_game_visibility.sql (its trigger went with game_rounds)
drop function if exists public._game_block_hidden(), public.game_hidden_ids(),
  public.game_admin_set_visible(text, boolean);
drop table if exists public.game_hidden;
