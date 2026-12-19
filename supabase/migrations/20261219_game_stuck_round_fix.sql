-- Fixes players getting locked out after leaving during a flight.
--
-- The multiplier grows as exp(pace * seconds^1.5). When nobody asks about a
-- round for about 35 minutes or more, that number is too large for Postgres
-- ("value overflows numeric format"). The round then cannot be settled, and the
-- player can neither open the game nor bet. The exponent is now capped at 50,
-- far above every allowed crash point and top multiplier (1,000,000 is about
-- e^13.8), so no round ends differently. Replaces only _game_mult.

create or replace function public._game_mult(p_round public.game_rounds, p_at timestamptz)
returns numeric language sql immutable as $$
  select exp(least(50, p_round.pace * power(greatest(0,
           extract(epoch from p_at - p_round.lift_off_at)), 1.5)));
$$;

-- Undo: run the _game_mult definition from 20261218_games.sql again, with
-- "create or replace".
