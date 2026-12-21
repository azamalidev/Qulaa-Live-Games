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
  /** First day counted; missing until the 20261219_game_admin_periods migration runs. */
  from?: string;
  games: AdminGame[];
  recent: RecentRound[];
  top_players: TopPlayer[];
}

/** One page of a longer list. */
export interface Page<T> {
  total: number;
  rows: T[];
}

/** Pages an admin sees in the admin layout: side bar, no game music. */
export const isAdminPage = (pathname: string) =>
  pathname === "/profile" || pathname === "/admin" || pathname.startsWith("/admin/");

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

const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

/** A page of a list, or null while the database lacks the function. */
const pageOf =
  <T,>(fn: string) =>
  async (days: number, page: number, size: number): Promise<Page<T> | null> => {
    try {
      const d = await rpc<Page<T>>(fn, { p_days: days, p_tz: timeZone(), p_page: page, p_size: size });
      return { total: Number(d.total), rows: d.rows };
    } catch (e) {
      if (/could not find the function/i.test((e as Error).message)) return null;
      throw e;
    }
  };

export const adminApi = {
  rounds: pageOf<RecentRound>("game_admin_rounds"),
  players: pageOf<TopPlayer>("game_admin_players"),

  isAdmin: async () => (await rpc<boolean>("game_is_admin")) === true,

  dashboard: async (days: number): Promise<Dashboard> => {
    const tz = timeZone();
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

  /** Show or hide a game for players; returns the hidden games. */
  setVisible: (game: string, visible: boolean) =>
    rpc<string[]>("game_admin_set_visible", { p_game: game, p_visible: visible }),

  overview: async (days: number): Promise<Overview> => {
    try {
      return await rpc<Overview>("game_admin_overview", { p_days: days, p_tz: timeZone() });
    } catch (e) {
      // Before the migration the function has no p_tz and counts back in hours.
      if (!/could not find the function/i.test((e as Error).message)) throw e;
      return rpc<Overview>("game_admin_overview", { p_days: days });
    }
  },
};
