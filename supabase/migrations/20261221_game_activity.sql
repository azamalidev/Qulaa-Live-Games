-- Real activity for a game's screen: rounds in the last 24 hours and the
-- latest wins of the last 7 days. Everything comes from game_rounds.
-- Additive: one new read-only function. No table and no other function changes.
--
-- Wins of private or banned accounts are left out; their rounds still count.
-- No user ids are returned.

begin;

create or replace function public.game_activity(p_game text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform _game_uid(); -- signed-in players only
  return jsonb_build_object(
    'rounds_24h', (select count(*) from game_rounds
                    where game_id = p_game and status <> 'flying'
                      and created_at > now() - interval '24 hours'),
    'wins', (select coalesce(jsonb_agg(jsonb_build_object(
          'id', x.id, 'name', x.name, 'mult', x.cashout_mult,
          'payout', x.payout, 'seconds_ago', x.seconds_ago)
          order by x.seconds_ago), '[]')
      from (select r.id, u."displayName" as name, r.cashout_mult, r.payout,
                   greatest(0, extract(epoch from now() - r.created_at))::int as seconds_ago
              from game_rounds r join users u on u.id = r.user_id
             where r.game_id = p_game and r.status = 'won' and r.payout > r.bet
               and r.created_at > now() - interval '7 days'
               and not coalesce(u."isPrivateAccount", false)
               and not coalesce(u."isBanned", false)
             order by r.created_at desc limit 10) x));
end $$;

revoke all on function public.game_activity(text) from public, anon;
grant execute on function public.game_activity(text) to authenticated;

notify pgrst, 'reload schema';

commit;

-- Undo: drop function public.game_activity(text);
