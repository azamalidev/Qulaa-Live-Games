-- Show or hide each game for players, from the admin Games page.
-- Additive: one new table, three new functions and a trigger on game_rounds.
-- Works for games that have no row in public.games yet (coming soon).
--
-- Hidden is not the same as closed (games.is_enabled): a closed game stays in
-- the lobby marked "Closed"; a hidden one is not listed at all. Neither takes
-- new rounds, and rounds already in flight finish normally.

begin;

create table public.game_hidden (
  game_id   text primary key check (game_id ~ '^[a-z0-9-]{1,40}$'),
  hidden_at timestamptz not null default now(),
  hidden_by text not null
);
alter table public.game_hidden enable row level security;
revoke all on public.game_hidden from public, anon, authenticated;

-- Ids of the hidden games, for the lobby.
create function public.game_hidden_ids() returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(game_id order by game_id), '{}') from game_hidden;
$$;

-- Admins: show or hide a game. Every change goes to admin_audit_log.
create function public.game_admin_set_visible(p_game text, p_visible boolean)
returns text[]
language plpgsql security definer set search_path = public as $$
declare uid text := _game_uid();
begin
  if not _game_is_admin(uid) then
    raise exception 'admins only' using errcode = '42501';
  end if;
  if p_visible is null then raise exception 'visible must be true or false'; end if;

  if p_visible then
    delete from game_hidden where game_id = p_game;
  else
    insert into game_hidden (game_id, hidden_by) values (p_game, uid)
    on conflict (game_id) do nothing;
  end if;
  if found then
    insert into admin_audit_log (admin_id, action, target_user, reason, data)
    values (uid, 'game_visibility_update', null, p_game,
            jsonb_build_object('game', p_game, 'visible', p_visible));
  end if;
  return game_hidden_ids();
end $$;

-- A hidden game takes no new rounds, even from a page that was already open.
-- Raising here undoes the whole game_start call, so the bet is not taken.
create function public._game_block_hidden() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from game_hidden where game_id = new.game_id) then
    raise exception 'This game is not available right now.';
  end if;
  return new;
end $$;

create trigger game_rounds_block_hidden before insert on public.game_rounds
  for each row execute function public._game_block_hidden();

revoke all on function public.game_hidden_ids(),
  public.game_admin_set_visible(text, boolean), public._game_block_hidden()
  from public, anon, authenticated;
grant execute on function public.game_hidden_ids(),
  public.game_admin_set_visible(text, boolean) to authenticated;

notify pgrst, 'reload schema';

commit;

-- Undo:
--   drop trigger game_rounds_block_hidden on public.game_rounds;
--   drop function public._game_block_hidden(), public.game_hidden_ids(),
--     public.game_admin_set_visible(text, boolean);
--   drop table public.game_hidden;
