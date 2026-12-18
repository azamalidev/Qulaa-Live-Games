/**
 * Shared game core: types and server calls that every game uses.
 * A game's own rules, types and calls live in lib/games/<game>.ts.
 * The server settles every round and moves the coins.
 */
import { supabaseBrowser } from "./supabase/client";

/** One row of public.games. `config` holds that game's own settings. */
export interface GameSettings<C = Record<string, unknown>> {
  id: string;
  name: string;
  is_enabled: boolean;
  house_edge: number;
  min_bet: number;
  max_bet: number;
  config: C;
}

/** Fields every round has, whatever the game. */
export type RoundBase = {
  id: string;
  /** Missing on rounds from before games other than rocket existed. */
  game_id?: string;
  status: string; // "won" and "lost" are final; anything else is still running
  bet: number;
  payout: number;
  created_at: string;
};

/** A finished or running round: the shared fields plus the game's own. */
export type AnyRound = RoundBase & Record<string, unknown>;

export interface History {
  rounds: AnyRound[];
  played: number;
  won: number;
  lost: number;
}

/** Calls a Postgres function; its error message becomes the thrown error. */
export async function rpc<T>(fn: string, args: Record<string, unknown> = {}) {
  const { data, error } = await supabaseBrowser().rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

/** Postgres numerics arrive as strings: convert the named fields. */
export function numbers<T extends object>(row: T, keys: (keyof T)[]): T {
  const out = { ...row };
  for (const k of keys) {
    const v = out[k];
    if (v !== null && v !== undefined) out[k] = Number(v) as T[keyof T];
  }
  return out;
}

const baseRound = (r: AnyRound) =>
  numbers(r, ["bet", "payout"]) as AnyRound;

export const gameApi = {
  /** Settings, balance and any round still running, for one game. */
  get: async <C, R>(game: string, toRound: (r: R) => R) => {
    const d = await rpc<{
      game: GameSettings<C>;
      balance: number;
      round: R | null;
      server_now: string;
    }>("game_get", { p_game: game });
    return {
      ...d,
      game: numbers(d.game, ["house_edge", "min_bet", "max_bet"]),
      balance: Number(d.balance),
      round: d.round ? toRound(d.round) : null,
    };
  },

  /** Is a game open to new rounds? null when the server has no such game. */
  isOpen: async (game: string): Promise<boolean | null> => {
    try {
      const d = await rpc<{ game: { is_enabled: boolean } }>("game_get", {
        p_game: game,
      });
      return d.game.is_enabled;
    } catch {
      return null;
    }
  },

  /** The player's finished rounds across all games, newest first. */
  history: async (limit = 30): Promise<History> => {
    const d = await rpc<History>("game_my_history", { p_limit: limit });
    return {
      rounds: d.rounds.map(baseRound),
      played: Number(d.played),
      won: Number(d.won),
      lost: Number(d.lost),
    };
  },
};
