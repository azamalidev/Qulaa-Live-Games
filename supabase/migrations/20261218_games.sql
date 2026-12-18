-- Qulaa Live web games.
--
-- Additive only: creates new tables and new functions, all named game*. It does
-- not alter, rename or drop anything that already exists. The only writes to
-- existing tables are the ones the app itself makes for every coin change:
--   * public.users."totalCoins"        bet taken, winnings paid
--   * public.user_coin_history         one row per change (game_bet / game_win)
--   * public.admin_audit_log           one row per admin settings change
-- Undo with 20261218_games_rollback.sql.
--
-- Everything that decides money runs here, never in the browser: the crash
-- point is created and kept on the server and the cash-out multiplier is read
-- from the server clock.

-- ---------------------------------------------------------------- tables

create table public.games (
  id          text primary key,
  name        text not null,
  is_enabled  boolean not null default true,
  -- Share of all bets the house keeps on average. Win chance at m = (1-edge)/m.
  house_edge  numeric(5,4) not null default 0.15
              check (house_edge >= 0 and house_edge <= 0.5),
  min_bet     bigint not null default 10 check (min_bet >= 1),
  max_bet     bigint not null default 10000,
  -- ignition_ms, and per risk level: pace (speed) and max (top multiplier)
  config      jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now(),
  updated_by  text,
  check (max_bet >= min_bet)
);

insert into public.games (id, name, config) values (
  'rocket',
  'Rocket Crash',
  '{"ignition_ms": 1400,
    "risks": {
      "low":    {"label": "Low",    "pace": 0.022, "max": 20},
      "medium": {"label": "Medium", "pace": 0.035, "max": 100},
      "high":   {"label": "High",   "pace": 0.06,  "max": 1000}}}'
);

create table public.game_rounds (
  id            uuid primary key default gen_random_uuid(),
  game_id       text not null references public.games (id),
  -- No foreign key to users on purpose: it must never block deleting a user.
  user_id       text not null,
  bet           bigint not null check (bet > 0),
  risk          text not null,
  pace          numeric not null,
  max_mult      numeric(12,2) not null,
  auto_cashout  numeric(12,2),
  house_edge    numeric(5,4) not null,   -- settings at the time of the bet
  crash_point   numeric(12,2) not null,  -- never sent to the player mid-flight
  lift_off_at   timestamptz not null,
  status        text not null default 'flying'
                check (status in ('flying', 'won', 'lost')),
  cashout_mult  numeric(12,2),
  payout        bigint not null default 0,
  created_at    timestamptz not null default now(),
  settled_at    timestamptz
);
create index game_rounds_user_idx on public.game_rounds (user_id, created_at desc);
create index game_rounds_game_idx on public.game_rounds (game_id, created_at desc);
-- One round in flight per player.
create unique index game_rounds_one_flying
  on public.game_rounds (user_id) where status = 'flying';

-- One-time codes that move a signed-in app user to the website.
create table public.game_launch_codes (
  code_hash   text primary key,
  user_id     text not null,
  expires_at  timestamptz not null,
  used_at     timestamptz,
  created_at  timestamptz not null default now()
);

-- Nobody reads or writes these tables directly; only the functions below.
alter table public.games             enable row level security;
alter table public.game_rounds       enable row level security;
alter table public.game_launch_codes enable row level security;
revoke all on public.games, public.game_rounds, public.game_launch_codes
  from anon, authenticated;

-- ---------------------------------------------------------------- helpers

create function public._game_uid() returns text
language plpgsql stable set search_path = public as $$
declare uid text := auth.uid()::text;
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  return uid;
end $$;

create function public._game_is_admin(p_uid text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from users where id = p_uid and "isAdmin")
      or exists (select 1 from privileged_accounts where user_id = p_uid);
$$;

-- Multiplier after the engines ignite; 1.00 on the pad.
create function public._game_mult(p_round public.game_rounds, p_at timestamptz)
returns numeric language sql immutable as $$
  select exp(p_round.pace * power(greatest(0,
           extract(epoch from p_at - p_round.lift_off_at)), 1.5));
$$;

-- P(crash point >= m) = (1 - edge) / m, from a strong random source.
create function public._game_crash_point(p_edge numeric) returns numeric
language plpgsql volatile as $$
declare u numeric;
begin
  -- 48 random bits from a v4 UUID, scaled to [0, 1)
  u := ('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))
         ::bit(48)::bigint / 281474976710656.0;
  return least(1000000, greatest(1, floor((1 - p_edge) / (1 - u) * 100) / 100));
end $$;

create function public._game_balance(p_uid text) returns bigint
language sql stable security definer set search_path = public as $$
  select coalesce("totalCoins", 0) from users where id = p_uid;
$$;

-- Close a round. Pays out when won. Caller holds the row lock.
create function public._game_finish(p_round public.game_rounds, p_mult numeric)
returns public.game_rounds
language plpgsql security definer set search_path = public as $$
declare
  r public.game_rounds;
  won boolean := p_mult is not null;
  pay bigint := case when p_mult is null then 0 else floor(p_round.bet * p_mult) end;
begin
  update game_rounds
     set status = case when won then 'won' else 'lost' end,
         cashout_mult = p_mult, payout = pay, settled_at = clock_timestamp()
   where id = p_round.id
  returning * into r;

  if won and pay > 0 then
    update users set "totalCoins" = coalesce("totalCoins", 0) + pay
     where id = p_round.user_id;
    insert into user_coin_history (id, "userId", type, amount, data)
    values ('game_' || gen_random_uuid(), p_round.user_id, 'game_win', pay,
            jsonb_build_object('game', p_round.game_id, 'round', p_round.id,
                               'bet', p_round.bet, 'multiplier', p_mult));
  end if;
  return r;
end $$;

-- Settle a flying round if it has ended by now (crash or auto cash-out).
create function public._game_resolve(p_round public.game_rounds)
returns public.game_rounds
language plpgsql security definer set search_path = public as $$
declare
  m numeric;
  target numeric;
begin
  if p_round.status <> 'flying' then return p_round; end if;
  m := _game_mult(p_round, clock_timestamp());
  target := least(coalesce(p_round.auto_cashout, p_round.max_mult), p_round.max_mult);
  if target <= p_round.crash_point and m >= target then
    return _game_finish(p_round, target);
  elsif m >= p_round.crash_point then
    return _game_finish(p_round, null);
  end if;
  return p_round;
end $$;

-- What the player may see. The crash point only once the round is over.
create function public._game_view(p_round public.game_rounds) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'id', p_round.id,
    'status', p_round.status,
    'bet', p_round.bet,
    'risk', p_round.risk,
    'pace', p_round.pace,
    'max_mult', p_round.max_mult,
    'auto_cashout', p_round.auto_cashout,
    'lift_off_at', p_round.lift_off_at,
    'crash_point', case when p_round.status = 'flying' then null
                        else p_round.crash_point end,
    'cashout_mult', p_round.cashout_mult,
    'payout', p_round.payout,
    'created_at', p_round.created_at);
$$;

-- ---------------------------------------------------------------- player API

-- Game settings, the player's balance and any round still in flight.
create function public.game_get(p_game text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid text := _game_uid();
  g games;
  r game_rounds;
begin
  select * into g from games where id = p_game;
  if not found then raise exception 'unknown game'; end if;

  select * into r from game_rounds
   where user_id = uid and status = 'flying' for update;
  if found then r := _game_resolve(r); end if;

  return jsonb_build_object(
    'game', jsonb_build_object('id', g.id, 'name', g.name,
      'is_enabled', g.is_enabled, 'house_edge', g.house_edge,
      'min_bet', g.min_bet, 'max_bet', g.max_bet, 'config', g.config),
    'balance', _game_balance(uid),
    'round', case when r.status = 'flying' then _game_view(r) end,
    'server_now', clock_timestamp());
end $$;

create function public.game_start(
  p_game text, p_bet bigint, p_risk text, p_auto_cashout numeric default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid text := _game_uid();
  g games;
  level jsonb;
  stale game_rounds;
  r game_rounds;
  bal bigint;
begin
  select * into g from games where id = p_game;
  if not found then raise exception 'unknown game'; end if;
  if not g.is_enabled then raise exception 'This game is closed right now.'; end if;
  if p_bet is null or p_bet < g.min_bet or p_bet > g.max_bet then
    raise exception 'Bet must be between % and % coins.', g.min_bet, g.max_bet;
  end if;
  level := g.config -> 'risks' -> p_risk;
  if level is null then raise exception 'unknown risk level'; end if;
  if p_auto_cashout is not null and p_auto_cashout < 1.01 then
    raise exception 'Auto cash out must be at least 1.01x.';
  end if;

  -- Close anything left over from an earlier visit.
  for stale in select * from game_rounds
                where user_id = uid and status = 'flying' for update loop
    stale := _game_resolve(stale);
    if stale.status = 'flying' then
      raise exception 'Finish the round in flight first.';
    end if;
  end loop;

  update users set "totalCoins" = "totalCoins" - p_bet
   where id = uid and coalesce("totalCoins", 0) >= p_bet
  returning "totalCoins" into bal;
  if not found then raise exception 'Not enough coins.'; end if;

  insert into game_rounds (game_id, user_id, bet, risk, pace, max_mult,
                           auto_cashout, house_edge, crash_point, lift_off_at)
  values (g.id, uid, p_bet, p_risk, (level ->> 'pace')::numeric,
          (level ->> 'max')::numeric, round(p_auto_cashout, 2), g.house_edge,
          _game_crash_point(g.house_edge),
          clock_timestamp()
            + make_interval(secs => coalesce((g.config ->> 'ignition_ms')::int, 1400) / 1000.0))
  returning * into r;

  insert into user_coin_history (id, "userId", type, amount, data)
  values ('game_' || gen_random_uuid(), uid, 'game_bet', p_bet,
          jsonb_build_object('game', g.id, 'round', r.id));

  return jsonb_build_object('round', _game_view(r), 'balance', bal,
                            'server_now', clock_timestamp());
end $$;

-- Polled during a flight: reports a crash or an auto cash-out.
create function public.game_check(p_round uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid text := _game_uid();
  r game_rounds;
begin
  select * into r from game_rounds
   where id = p_round and user_id = uid for update;
  if not found then raise exception 'round not found'; end if;
  r := _game_resolve(r);
  return jsonb_build_object('round', _game_view(r), 'balance', _game_balance(uid),
                            'server_now', clock_timestamp());
end $$;

create function public.game_cashout(p_round uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid text := _game_uid();
  r game_rounds;
  m numeric;
begin
  select * into r from game_rounds
   where id = p_round and user_id = uid for update;
  if not found then raise exception 'round not found'; end if;

  r := _game_resolve(r); -- may already have crashed or auto-cashed
  if r.status = 'flying' then
    m := floor(_game_mult(r, clock_timestamp()) * 100) / 100;
    if m < 1.01 then raise exception 'The rocket has not taken off yet.'; end if;
    r := _game_finish(r, m);
  end if;
  return jsonb_build_object('round', _game_view(r), 'balance', _game_balance(uid),
                            'server_now', clock_timestamp());
end $$;

-- The player's recent rounds and totals, for the profile page.
create function public.game_my_history(p_limit int default 30) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid text := _game_uid();
begin
  return jsonb_build_object(
    'rounds', coalesce((select jsonb_agg(_game_view(x.r) order by (x.r).created_at desc)
      from (select r from game_rounds r where r.user_id = uid and r.status <> 'flying'
            order by r.created_at desc limit least(greatest(p_limit, 1), 100)) x), '[]'),
    'played', (select count(*) from game_rounds where user_id = uid and status <> 'flying'),
    'won', (select count(*) from game_rounds where user_id = uid and status = 'won'),
    'lost', (select count(*) from game_rounds where user_id = uid and status = 'lost'));
end $$;

-- ---------------------------------------------------------------- app to web

-- Called by the mobile app with the player's session: a code valid once,
-- for 60 seconds, to open the website already signed in.
create function public.game_create_launch_code() returns text
language plpgsql security definer set search_path = public as $$
declare
  uid text := _game_uid();
  code text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  delete from game_launch_codes where expires_at < now() - interval '1 day';
  insert into game_launch_codes (code_hash, user_id, expires_at)
  values (encode(extensions.digest(code, 'sha256'), 'hex'), uid, now() + interval '60 seconds');
  return code;
end $$;

-- Server only (service role): uses up a code and says whose it was.
create function public.game_redeem_launch_code(p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare uid text;
begin
  update game_launch_codes set used_at = now()
   where code_hash = encode(extensions.digest(p_code, 'sha256'), 'hex')
     and used_at is null and expires_at > now()
  returning user_id into uid;
  return uid; -- null when unknown, used or expired
end $$;

-- ---------------------------------------------------------------- admin API

create function public.game_admin_overview(p_days int default 30) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid text := _game_uid();
  since timestamptz := now() - make_interval(days => least(greatest(p_days, 1), 365));
begin
  if not _game_is_admin(uid) then raise exception 'admins only' using errcode = '42501'; end if;
  return jsonb_build_object(
    'days', p_days,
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

-- Change settings. Every change is written to admin_audit_log.
create function public.game_admin_update(p_game text, p_changes jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid text := _game_uid();
  before games;
  after games;
begin
  if not _game_is_admin(uid) then raise exception 'admins only' using errcode = '42501'; end if;
  select * into before from games where id = p_game for update;
  if not found then raise exception 'unknown game'; end if;

  update games set
    is_enabled = coalesce((p_changes ->> 'is_enabled')::boolean, is_enabled),
    house_edge = coalesce((p_changes ->> 'house_edge')::numeric, house_edge),
    min_bet    = coalesce((p_changes ->> 'min_bet')::bigint, min_bet),
    max_bet    = coalesce((p_changes ->> 'max_bet')::bigint, max_bet),
    config     = case when p_changes ? 'risks'
                   then jsonb_set(config, '{risks}', p_changes -> 'risks') else config end,
    updated_at = now(),
    updated_by = uid
  where id = p_game
  returning * into after;

  -- Keep risk levels sane: speed and top multiplier within bounds.
  if exists (select 1 from jsonb_each(after.config -> 'risks') l
             where (l.value ->> 'pace')::numeric not between 0.005 and 0.5
                or (l.value ->> 'max')::numeric not between 1.5 and 1000000) then
    raise exception 'Risk levels need a speed of 0.005-0.5 and a top multiplier of 1.5-1000000.';
  end if;

  insert into admin_audit_log (admin_id, action, target_user, reason, data)
  values (uid, 'game_settings_update', null, p_game,
          jsonb_build_object('game', p_game,
            'before', to_jsonb(before) - 'updated_at' - 'updated_by',
            'after', to_jsonb(after) - 'updated_at' - 'updated_by'));
  return to_jsonb(after);
end $$;

create function public.game_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and public._game_is_admin(auth.uid()::text);
$$;

-- ---------------------------------------------------------------- access

revoke execute on function
  public._game_uid(), public._game_is_admin(text),
  public._game_mult(public.game_rounds, timestamptz), public._game_crash_point(numeric),
  public._game_balance(text), public._game_finish(public.game_rounds, numeric),
  public._game_resolve(public.game_rounds), public._game_view(public.game_rounds),
  public.game_get(text), public.game_start(text, bigint, text, numeric),
  public.game_check(uuid), public.game_cashout(uuid), public.game_my_history(int),
  public.game_create_launch_code(), public.game_redeem_launch_code(text),
  public.game_admin_overview(int), public.game_admin_update(text, jsonb),
  public.game_is_admin()
from public, anon, authenticated;

grant execute on function
  public.game_get(text), public.game_start(text, bigint, text, numeric),
  public.game_check(uuid), public.game_cashout(uuid), public.game_my_history(int),
  public.game_create_launch_code(), public.game_admin_overview(int),
  public.game_admin_update(text, jsonb), public.game_is_admin()
to authenticated;

grant execute on function public.game_redeem_launch_code(text) to service_role;
