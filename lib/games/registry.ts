/**
 * Every game the site knows about, in lobby order. To add a game:
 *  1. add its row to public.games (server rules and settings);
 *  2. add lib/games/<id>.ts (types, maths, server calls, describeRound);
 *  3. add an entry here with status "live" and app/games/<id>/page.tsx;
 *  4. optionally add its admin settings in components/admin/gameSettings.tsx.
 * Games marked "soon" get a coming-soon page at /games/<id> automatically.
 */
import { describeRocketRound } from "./rocket";

export type GameStatus = "live" | "soon";

export interface RoundSummary {
  /** e.g. "Cashed out at 1.50x" */
  title: string;
  /** e.g. "Medium risk · Crash point 2.48x" */
  detail: string;
}

export interface GameMeta {
  id: string;
  name: string;
  tagline: string;
  status: GameStatus;
  /** Tailwind gradient classes for the game's tile. */
  tile: string;
  /** Picture for tiles and the featured banner (in /public), if any. */
  image?: string;
  /** Short text for a finished round; games without one get a generic text. */
  describeRound?: (round: Record<string, unknown>) => RoundSummary;
}

export const GAMES: GameMeta[] = [
  {
    id: "rocket",
    name: "Rocket Crash",
    tagline: "Watch the multiplier climb. Cash out before the rocket crashes.",
    status: "live",
    tile: "from-[#d3268b] to-[#3a1580]",
    image: "/rocket.svg",
    describeRound: describeRocketRound,
  },
  {
    id: "roulette",
    name: "Roulette",
    tagline: "Pick a number or colour and spin.",
    status: "soon",
    tile: "from-[#a3173f] to-[#3d0b2b]",
  },
  {
    id: "lion-tiger",
    name: "Lion Tiger",
    tagline: "Two cards. The higher one wins.",
    status: "soon",
    tile: "from-[#5b2bd0] to-[#1f0d56]",
  },
  {
    id: "greedy-cat",
    name: "Greedy Cat",
    tagline: "Guess the cat's next meal.",
    status: "soon",
    tile: "from-[#0f6f86] to-[#0c2350]",
  },
];

/** Stored among the hidden games when an admin turns every game off. */
export const ALL_GAMES = "all-games";

/** Rounds saved before other games existed carry no game id: they are rocket. */
export const DEFAULT_GAME = "rocket";

export const getGame = (id: string | undefined | null) =>
  GAMES.find((g) => g.id === (id || DEFAULT_GAME));

export const liveGames = () => GAMES.filter((g) => g.status === "live");

/** Summary of any finished round, whichever game it is from. */
export function describeRound(round: Record<string, unknown>): RoundSummary {
  const game = getGame(round.game_id as string | undefined);
  if (game?.describeRound) return game.describeRound(round);
  return {
    title: round.status === "won" ? "Won" : "Lost",
    detail: game?.name ?? String(round.game_id ?? ""),
  };
}
