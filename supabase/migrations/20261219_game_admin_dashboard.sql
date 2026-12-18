-- Admin dashboard data: portal totals, this period vs the one before,
-- one row per day for charts, and totals per game.
-- Additive: one new read-only function. Nothing existing is changed.

create or replace function public.game_admin_dashboard(
  p_days int default 30, p_tz text default 'UTC')
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  uid text := _game_uid();
  d int := least(greatest(coalesce(p_days, 30), 1), 365);
  -- Days are counted in the admin's own time zone; unknown names fall back to UTC.
  tz text := case when exists (select 1 from pg_timezone_names where name = p_tz)
                  then p_tz else 'UTC' end;
  today date := (now() at time zone tz)::date;
  first_day date := today - (d - 1);
  since timestamptz := first_day::timestamp at time zone tz;
  prev_since timestamptz := (first_day - d)::timestamp at time zone tz;
  today_start timestamptz := today::timestamp at time zone tz;
begin
  if not _game_is_admin(uid) then
    raise exception 'admins only' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'days', d,
    'tz', tz,
    'from', first_day,
    'to', today,
    'portal', jsonb_build_object(
      'users', (select count(*) from users),
      'players_ever', (select count(distinct user_id) from game_rounds),
      'players_today', (select count(distinct user_id) from game_rounds
                         where created_at >= today_start),
      'rounds_today', (select count(*) from game_rounds
                        where created_at >= today_start and status <> 'flying'),
      'in_play_now', (select count(*) from game_rounds where status = 'flying')),
    'current', (select jsonb_build_object(
        'rounds', count(*),
        'players', count(distinct user_id),
        'wagered', coalesce(sum(bet), 0),
        'paid', coalesce(sum(payout), 0),
        'won', count(*) filter (where status = 'won'))
      from game_rounds where status <> 'flying' and created_at >= since),
    'previous', (select jsonb_build_object(
        'rounds', count(*),
        'players', count(distinct user_id),
        'wagered', coalesce(sum(bet), 0),
        'paid', coalesce(sum(payout), 0),
        'won', count(*) filter (where status = 'won'))
      from game_rounds
      where status <> 'flying' and created_at >= prev_since and created_at < since),
    'daily', (select jsonb_agg(jsonb_build_object(
        'day', g.day::date,
        'rounds', coalesce(x.rounds, 0),
        'players', coalesce(x.players, 0),
        'wagered', coalesce(x.wagered, 0),
        'paid', coalesce(x.paid, 0)) order by g.day)
      from generate_series(first_day::timestamp, today::timestamp, interval '1 day') as g(day)
      left join (
        select (created_at at time zone tz)::date as day,
               count(*) as rounds, count(distinct user_id) as players,
               sum(bet) as wagered, sum(payout) as paid
          from game_rounds
         where status <> 'flying' and created_at >= since
         group by 1) x on x.day = g.day::date),
    'by_game', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', gm.id, 'name', gm.name, 'is_enabled', gm.is_enabled,
        'house_edge', gm.house_edge,
        'rounds', coalesce(x.rounds, 0), 'players', coalesce(x.players, 0),
        'wagered', coalesce(x.wagered, 0), 'paid', coalesce(x.paid, 0))
        order by gm.id), '[]')
      from games gm
      left join (
        select game_id, count(*) as rounds, count(distinct user_id) as players,
               sum(bet) as wagered, sum(payout) as paid
          from game_rounds
         where status <> 'flying' and created_at >= since
         group by game_id) x on x.game_id = gm.id));
end $$;

revoke all on function public.game_admin_dashboard(int, text) from public, anon;
grant execute on function public.game_admin_dashboard(int, text) to authenticated;

-- Undo: drop function if exists public.game_admin_dashboard(int, text);
