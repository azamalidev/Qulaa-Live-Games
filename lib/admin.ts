/** Admin data: dashboard totals and charts, game settings, latest rounds. */
import type { AdminGame } from "@/components/admin/GamePanel";
import { rpc } from "./game";

export interface Totals {
  rounds: number;
  players: number;
  wagered: number;
  paid: number;
  won: number;
}

export interface Day {
  day: string; // YYYY-MM-DD in the admin's time zone
  rounds: number;
  players: number;
  wagered: number;
  paid: number;
}

export interface GameTotals extends Totals {
  id: string;
  name: string;
  is_enabled: boolean;
  house_edge: number;
}

export interface Dashboard {
  days: number;
  tz: string;
  from: string;
  to: string;
  portal: {
    users: number;
    players_ever: number;
    players_today: number;
    rounds_today: number;
    in_play_now: number;
  };
  current: Totals;
  previous: Totals;
  daily: Day[];
  by_game: GameTotals[];
}

/** A finished round from any game: shared fields, player, and the game's own. */
export type RecentRound = {
  id: string;
  game_id: string;
  player: string | null;
  player_display_id: string | null;
  player_photo: string | null;
  bet: number;
  status: string;
  payout: number;
  created_at: string;
} & Record<string, unknown>;

export interface TopPlayer {
  user_id: string;
  player: string | null;
  player_display_id: string | null;
  player_photo: string | null;
  rounds: number;
  wagered: number;
  net: number;
}

export interface Overview {
  games: AdminGame[];
  recent: RecentRound[];
  top_players: TopPlayer[];
}

export const PERIODS = [1, 7, 30, 90];

const num = <T extends object>(o: T): T =>
  Object.fromEntries(
    Object.entries(o).map(([k, v]) => [
      k,
      typeof v === "string" && v !== "" && !Number.isNaN(Number(v)) && k !== "day" && k !== "id"
        ? Number(v)
        : v,
    ])
  ) as T;

export const adminApi = {
  isAdmin: async () => (await rpc<boolean>("game_is_admin")) === true,

  dashboard: async (days: number): Promise<Dashboard> => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    const d = await rpc<Dashboard>("game_admin_dashboard", { p_days: days, p_tz: tz });
    return {
      ...d,
      portal: num(d.portal),
      current: num(d.current),
      previous: num(d.previous),
      daily: (d.daily ?? []).map(num),
      by_game: d.by_game.map(num),
    };
  },

  overview: (days: number) => rpc<Overview>("game_admin_overview", { p_days: days }),
};
