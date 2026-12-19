-- The admin "All games" switch, enforced on the server.
--
-- The switch is stored as the id 'all-games' in game_hidden, next to the
-- hidden games, so it uses the same functions, rights and audit log, and
-- turning it back on leaves each game's own show/hide setting as it was.
-- The site already obeys it; this makes the server refuse new rounds too.
-- Rounds in flight finish normally. Replaces only _game_block_hidden.

create or replace function public._game_block_hidden() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from game_hidden where game_id = 'all-games') then
    raise exception 'Games are under maintenance. Please check back soon.';
  end if;
  if exists (select 1 from game_hidden where game_id = new.game_id) then
    raise exception 'This game is not available right now.';
  end if;
  return new;
end $$;

-- Undo: run _game_block_hidden from 20261219_game_visibility.sql again, with
-- "create or replace".
