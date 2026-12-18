/**
 * Rocket Crash: its settings, round shape, maths and server calls.
 * The server decides every result: the maths here only animates what it
 * allows (see supabase/migrations/20261218_games.sql).
 */
import { gameApi, numbers, rpc, type GameSettings, type RoundBase } from "../game";

export const ROCKET_ID = "rocket";
export const MIN_CASHOUT = 1.01;

export interface RiskLevel {
  label: string;
  pace: number;
  max: number;
}

export interface RocketConfig {
  ignition_ms: number;
  risks: Record<string, RiskLevel>;
}

export type RocketSettings = GameSettings<RocketConfig>;

export type RocketRound = RoundBase & {
  status: "flying" | "won" | "lost";
  risk: string;
  pace: number;
  max_mult: number;
  auto_cashout: number | null;
  lift_off_at: string;
  crash_point: number | null; // hidden by the server until the round is over
  cashout_mult: number | null;
};

export interface RocketReply {
  round: RocketRound;
  balance: number;
  server_now: string;
}

/** Risk keys from slowest to fastest (Postgres jsonb does not keep order). */
export const riskOrder = (risks: Record<string, RiskLevel>) =>
  Object.keys(risks).sort((a, b) => risks[a].pace - risks[b].pace);

/** Same curve as public._game_mult: 1.00 until lift-off, then climbing. */
export const multiplierAt = (seconds: number, pace: number) =>
  Math.exp(pace * Math.max(0, seconds) ** 1.5);

/** Chance of the rocket reaching m, for a given house edge. */
export const winChance = (m: number, houseEdge: number) =>
  Math.min(1, (1 - houseEdge) / m);

const toRound = (r: RocketRound) =>
  numbers(r, ["bet", "payout", "pace", "max_mult", "auto_cashout", "crash_point", "cashout_mult"]);

const reply = (d: RocketReply): RocketReply => ({
  ...d,
  round: toRound(d.round),
  balance: Number(d.balance),
});

export const rocketApi = {
  get: () => gameApi.get<RocketConfig, RocketRound>(ROCKET_ID, toRound),
  start: async (bet: number, risk: string, auto: number | null) =>
    reply(
      await rpc<RocketReply>("game_start", {
        p_game: ROCKET_ID,
        p_bet: bet,
        p_risk: risk,
        p_auto_cashout: auto,
      })
    ),
  check: async (round: string) =>
    reply(await rpc<RocketReply>("game_check", { p_round: round })),
  cashout: async (round: string) =>
    reply(await rpc<RocketReply>("game_cashout", { p_round: round })),
};

const x = (v: unknown) => `${Number(v).toFixed(2)}x`;

/** One-line summary of a finished rocket round, for lists. */
export function describeRocketRound(r: Record<string, unknown>) {
  return {
    title: r.status === "won" ? `Cashed out at ${x(r.cashout_mult)}` : "Crashed",
    detail: [
      typeof r.risk === "string" && r.risk ? `${r.risk[0].toUpperCase()}${r.risk.slice(1)} risk` : null,
      r.crash_point != null ? `Crash point ${x(r.crash_point)}` : null,
    ]
      .filter(Boolean)
      .join(" · "),
  };
}
