-- Who played a game recently: the number of real players in the last 24 hours
-- and 7 days, and the names and photos of the latest three. All from game_rounds.
-- Additive: one new read-only function. No table and no other function changes.
--
-- Private and banned accounts are counted, but never named or pictured.
-- No user ids and no bets are returned.

begin;

create or replace function public.game_players(p_game text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform _game_uid(); -- signed-in players only
  return jsonb_build_object(
    'day', (select count(distinct user_id) from game_rounds
             where game_id = p_game and created_at > now() - interval '24 hours'),
    'week', (select count(distinct user_id) from game_rounds
              where game_id = p_game and created_at > now() - interval '7 days'),
    'latest', (select coalesce(jsonb_agg(jsonb_build_object(
          'name', x.name, 'photo', x.photo) order by x.last_at desc), '[]')
      from (select u."displayName" as name, u."photoUrl" as photo, r.last_at
              from (select user_id, max(created_at) as last_at from game_rounds
                     where game_id = p_game and created_at > now() - interval '7 days'
                     group by user_id) r
              join users u on u.id = r.user_id
             where not coalesce(u."isPrivateAccount", false)
               and not coalesce(u."isBanned", false)
             order by r.last_at desc limit 3) x));
end $$;

revoke all on function public.game_players(text) from public, anon;
grant execute on function public.game_players(text) to authenticated;

notify pgrst, 'reload schema';

commit;

-- Undo: drop function public.game_players(text);
