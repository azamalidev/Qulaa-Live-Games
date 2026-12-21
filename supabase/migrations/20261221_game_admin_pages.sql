-- Pages for the admin dashboard's lists: every finished round and every player
-- of the chosen period, not only the latest 50 and the top 10.
-- Additive: two new read-only functions, admins only. Nothing else changes.

begin;

create or replace function public.game_admin_rounds(
  p_days int, p_tz text, p_page int, p_size int default 10) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  uid text := _game_uid();
  d int := least(greatest(coalesce(p_days, 30), 1), 365);
  tz text := case when exists (select 1 from pg_timezone_names where name = p_tz)
                  then p_tz else 'UTC' end;
  since timestamptz := ((now() at time zone tz)::date - (d - 1))::timestamp at time zone tz;
  size int := least(greatest(coalesce(p_size, 10), 1), 100);
  skip bigint := greatest(coalesce(p_page, 0), 0)::bigint * size;
begin
  if not _game_is_admin(uid) then raise exception 'admins only' using errcode = '42501'; end if;
  return jsonb_build_object(
    'total', (select count(*) from game_rounds
               where status <> 'flying' and created_at >= since),
    'rows', (select coalesce(jsonb_agg(x order by x.created_at desc, x.id), '[]') from (
      select r.id, r.game_id, r.user_id, u."displayName" as player, u."displayId" as player_display_id,
             u."photoUrl" as player_photo,
             r.bet, r.risk, r.status, r.crash_point, r.cashout_mult, r.payout, r.created_at
        from (select * from game_rounds
               where status <> 'flying' and created_at >= since
               order by created_at desc, id limit size offset skip) r
        left join users u on u.id = r.user_id) x));
end $$;

-- Players by net gain, biggest first.
create or replace function public.game_admin_players(
  p_days int, p_tz text, p_page int, p_size int default 10) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  uid text := _game_uid();
  d int := least(greatest(coalesce(p_days, 30), 1), 365);
  tz text := case when exists (select 1 from pg_timezone_names where name = p_tz)
                  then p_tz else 'UTC' end;
  since timestamptz := ((now() at time zone tz)::date - (d - 1))::timestamp at time zone tz;
  size int := least(greatest(coalesce(p_size, 10), 1), 100);
  skip bigint := greatest(coalesce(p_page, 0), 0)::bigint * size;
begin
  if not _game_is_admin(uid) then raise exception 'admins only' using errcode = '42501'; end if;
  return jsonb_build_object(
    'total', (select count(distinct user_id) from game_rounds
               where status <> 'flying' and created_at >= since),
    'rows', (select coalesce(jsonb_agg(x order by x.net desc, x.user_id), '[]') from (
      select r.user_id, u."displayName" as player, u."displayId" as player_display_id,
             u."photoUrl" as player_photo, r.rounds, r.wagered, r.net
        from (select user_id, count(*) as rounds, sum(bet) as wagered,
                     sum(payout) - sum(bet) as net
                from game_rounds
               where status <> 'flying' and created_at >= since
               group by user_id
               order by sum(payout) - sum(bet) desc, user_id limit size offset skip) r
        left join users u on u.id = r.user_id) x));
end $$;

revoke all on function public.game_admin_rounds(int, text, int, int),
  public.game_admin_players(int, text, int, int) from public, anon;
grant execute on function public.game_admin_rounds(int, text, int, int),
  public.game_admin_players(int, text, int, int) to authenticated;

notify pgrst, 'reload schema';

commit;

-- Undo: drop function public.game_admin_rounds(int, text, int, int),
--   public.game_admin_players(int, text, int, int);
