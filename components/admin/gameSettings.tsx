import type { ComponentType } from "react";
import RocketSettings from "./RocketSettings";

/** What every game's admin settings section receives. */
export interface GameSettingsProps<C = Record<string, unknown>> {
  /** The game's current public.games.config. */
  config: C;
  /** House edge typed in the form, as a fraction (0.15 = 15%). */
  edge: number;
  /** Change the House edge field; takes a fraction. */
  onEdge: (edge: number) => void;
  maxBet: number;
  /** Report changed fields; they are sent with the common ones on save. */
  onChange: (changes: Record<string, unknown>) => void;
}

/**
 * Game-specific admin sections, by game id. A game without one gets only
 * the common settings (open, house edge, minimum and maximum bet).
 * game_admin_update on the server must accept any field a section sends.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const GAME_SETTINGS: Record<string, ComponentType<GameSettingsProps<any>>> = {
  rocket: RocketSettings,
};
