-- "Today" on the admin Games page now means since midnight, as it already does
-- on the dashboard; it used to mean the last 24 hours. Periods are whole days in
-- the admin's own time zone (new p_tz). Only game_admin_overview is replaced:
-- no table and no other function is touched, and calls without p_tz still work.

begin;

drop function if exists public.game_admin_overview(int);

create function public.game_admin_overview(
  p_days int default 30, p_tz text default 'UTC') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid text := _game_uid();
  d int := least(greatest(coalesce(p_days, 30), 1), 365);
  tz text := case when exists (select 1 from pg_timezone_names where name = p_tz)
                  then p_tz else 'UTC' end;
  first_day date := (now() at time zone tz)::date - (d - 1);
  since timestamptz := first_day::timestamp at time zone tz;
begin
  if not _game_is_admin(uid) then raise exception 'admins only' using errcode = '42501'; end if;
  return jsonb_build_object(
    'days', d,
    'from', first_day,
    'games', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', g.id, 'name', g.name, 'is_enabled', g.is_enabled,
      'house_edge', g.house_edge, 'min_bet', g.min_bet, 'max_bet', g.max_bet,
      'config', g.config, 'updated_at', g.updated_at,
      'stats', (select jsonb_build_object(
          'rounds', count(*),
          'players', count(distinct user_id),
          'wagered', coalesce(sum(bet), 0),
          'paid', coalesce(sum(payout), 0),
          'won', count(*) filter (where status = 'won'),
          'lost', count(*) filter (where status = 'lost'),
          'biggest_win', coalesce(max(payout), 0))
        from game_rounds r
        where r.game_id = g.id and r.status <> 'flying' and r.created_at >= since)
      ) order by g.id), '[]') from games g),
    'recent', (select coalesce(jsonb_agg(x order by x.created_at desc), '[]') from (
      select r.id, r.game_id, r.user_id, u."displayName" as player, u."displayId" as player_display_id,
             u."photoUrl" as player_photo,
             r.bet, r.risk, r.status, r.crash_point, r.cashout_mult, r.payout, r.created_at
        from game_rounds r left join users u on u.id = r.user_id
       where r.status <> 'flying'
       order by r.created_at desc limit 50) x),
    'top_players', (select coalesce(jsonb_agg(x), '[]') from (
      select r.user_id, max(u."displayName") as player, max(u."displayId") as player_display_id,
             max(u."photoUrl") as player_photo,
             count(*) as rounds, sum(r.bet) as wagered, sum(r.payout) - sum(r.bet) as net
        from game_rounds r left join users u on u.id = r.user_id
       where r.status <> 'flying' and r.created_at >= since
       group by r.user_id order by sum(r.payout) - sum(r.bet) desc limit 10) x));
end $$;

revoke all on function public.game_admin_overview(int, text) from public, anon;
grant execute on function public.game_admin_overview(int, text) to authenticated;

-- Let the API see the new signature right away.
notify pgrst, 'reload schema';

commit;

-- Undo: drop function public.game_admin_overview(int, text); then run
-- 20261218_game_admin_photos.sql and
--   revoke all on function public.game_admin_overview(int) from public, anon;
--   grant execute on function public.game_admin_overview(int) to authenticated;
