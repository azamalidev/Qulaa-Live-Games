/**
 * House edge: the share of every stake the house keeps on average.
 * This is the ONE number to change to make winning harder or easier
 * (0.15 = 15% edge = 85% return to player). The Rules text reads it too,
 * so what players are told always matches what the game does.
 */
export const HOUSE_EDGE = 0.15;
export const RTP = 1 - HOUSE_EDGE;

export const MIN_CASHOUT = 1.01;

/** Risk levels change speed and the maximum multiplier, not the house edge. */
export const RISKS = {
  low: { label: "Low", pace: 0.022, max: 20 },
  medium: { label: "Medium", pace: 0.035, max: 100 },
  high: { label: "High", pace: 0.06, max: 1000 },
} as const;
export type Risk = keyof typeof RISKS;

/**
 * P(rocket reaches m) = RTP / m, so every cash-out strategy returns RTP on
 * average. The result never depends on the player, the stake or past rounds.
 */
export function genCrashPoint(): number {
  const u = crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32; // [0, 1)
  return Math.max(1, Math.floor((RTP / (1 - u)) * 100) / 100);
}

/** Chance of the rocket reaching a multiplier, from 0 to 1. */
export const winChance = (m: number) => Math.min(1, RTP / m);

/** Engines burn on the pad this long before the multiplier starts to climb. */
export const IGNITION_MS = 1400;

/**
 * Gentle take-off that keeps speeding up. On Medium 1.2x takes about 3 s, 2x
 * 7 s and 10x 16 s. Timing is only for show: it does not affect the odds.
 */
export const multiplierAt = (seconds: number, pace: number) =>
  Math.exp(pace * Math.max(0, seconds) ** 1.5);
