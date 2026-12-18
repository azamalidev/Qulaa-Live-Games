-- Checks public.game_* end to end, then throws everything away.
-- Run in the SQL editor in ONE go, together with nothing else. It raises an
-- error on purpose at the end, so Postgres rolls back every change it made.
-- Expect: ERROR: DRYRUN PASS (rolled back)
do $dry$
declare
  fails text[] := '{}';
  pid text; aid text;
  bal0 bigint; bal1 bigint;
  res jsonb; rid uuid; code text; p numeric;
begin
  select id into pid from users where "totalCoins" >= 1000 and not coalesce("isAdmin", false)
   order by "createdAt" desc limit 1;
  select id into aid from users where "isAdmin" limit 1;
  perform set_config('request.jwt.claims', json_build_object('sub', pid, 'role', 'authenticated')::text, true);
  bal0 := _game_balance(pid);

  res := game_get('rocket');
  if not (res ? 'game') then fails := fails || 'get'::text; end if;

  res := game_start('rocket', 10, 'medium', null);
  rid := (res -> 'round' ->> 'id')::uuid;
  if _game_balance(pid) <> bal0 - 10 then fails := fails || 'bet not taken'::text; end if;
  if (res -> 'round' ->> 'crash_point') is not null then fails := fails || 'crash point leaked'::text; end if;

  begin
    perform game_cashout(rid);
    fails := fails || 'cash out during ignition allowed'::text;
  exception when others then null;
  end;
  begin
    perform game_start('rocket', 10, 'medium', null);
    fails := fails || 'two rounds at once allowed'::text;
  exception when others then null;
  end;

  update game_rounds set lift_off_at = clock_timestamp() - interval '8 seconds', crash_point = 50 where id = rid;
  res := game_cashout(rid);
  if res -> 'round' ->> 'status' <> 'won' then fails := fails || 'cash out did not win'::text; end if;
  if _game_balance(pid) <> bal0 - 10 + (res -> 'round' ->> 'payout')::bigint then fails := fails || 'payout not credited'::text; end if;
  if (res -> 'round' ->> 'payout')::bigint <> floor(10 * (res -> 'round' ->> 'cashout_mult')::numeric) then fails := fails || 'payout math'::text; end if;
  bal1 := _game_balance(pid);
  res := game_cashout(rid);
  if _game_balance(pid) <> bal1 then fails := fails || 'paid twice'::text; end if;

  res := game_start('rocket', 10, 'low', 3);
  rid := (res -> 'round' ->> 'id')::uuid;
  update game_rounds set lift_off_at = clock_timestamp() - interval '30 seconds', crash_point = 1.5 where id = rid;
  res := game_check(rid);
  if res -> 'round' ->> 'status' <> 'lost' or (res -> 'round' ->> 'crash_point')::numeric <> 1.5 then fails := fails || 'crash'::text; end if;

  res := game_start('rocket', 10, 'low', 2);
  rid := (res -> 'round' ->> 'id')::uuid;
  update game_rounds set lift_off_at = clock_timestamp() - interval '30 seconds', crash_point = 5 where id = rid;
  res := game_check(rid);
  if res -> 'round' ->> 'status' <> 'won' or (res -> 'round' ->> 'cashout_mult')::numeric <> 2 then fails := fails || 'auto cash out'::text; end if;

  res := game_my_history(10);
  if (res ->> 'played')::int <> 3 then fails := fails || 'history'::text; end if;
  if (select count(*) from user_coin_history where "userId" = pid and type in ('game_bet','game_win')) <> 5 then fails := fails || 'coin history rows'::text; end if;

  begin
    perform game_admin_overview(30);
    fails := fails || 'player reached admin'::text;
  exception when others then null;
  end;

  code := game_create_launch_code();
  if game_redeem_launch_code(code) is distinct from pid then fails := fails || 'launch code'::text; end if;
  if game_redeem_launch_code(code) is not null then fails := fails || 'launch code reused'::text; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', aid, 'role', 'authenticated')::text, true);
  res := game_admin_overview(30);
  if (res -> 'games' -> 0 -> 'stats' ->> 'rounds')::int <> 3 then fails := fails || 'admin stats'::text; end if;
  res := game_admin_update('rocket', '{"house_edge": 0.1}');
  if (res ->> 'house_edge')::numeric <> 0.1 then fails := fails || 'admin update'::text; end if;
  if not exists (select 1 from admin_audit_log where action = 'game_settings_update') then fails := fails || 'audit log'::text; end if;

  select avg((_game_crash_point(0.15) >= 2)::int) into p from generate_series(1, 40000);
  if p not between 0.41 and 0.44 then fails := fails || ('odds ' || round(p, 3))::text; end if;

  if cardinality(fails) = 0 then
    raise exception 'DRYRUN PASS (rolled back)';
  end if;
  raise exception 'DRYRUN FAIL: %', array_to_string(fails, ' | ');
end $dry$;
