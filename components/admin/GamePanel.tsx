"use client";

import Link from "next/link";
import { useState } from "react";
import { fmt } from "@/lib/format";
import { rpc, type GameSettings } from "@/lib/game";
import { Coin } from "../Icons";
import { GAME_SETTINGS } from "./gameSettings";

export interface GameStats {
  rounds: number;
  players: number;
  wagered: number;
  paid: number;
  won: number;
  lost: number;
  biggest_win: number;
}

export type AdminGame = GameSettings & { updated_at: string; stats: GameStats };

const pct = (n: number) => `${Math.round(n * 1000) / 10}%`;
/** 0.1525 as "15.25", the form the House edge field uses. */
const toPercent = (n: number) => String(Math.round(n * 10000) / 100);
const field =
  "mt-1.5 w-full rounded-xl border border-white/15 bg-black/35 px-4 py-2.5 outline-none focus:border-gold";

/** Stats and settings for one game: the common part plus its own section. */
export default function GamePanel({
  game,
  days,
  from,
  switching = false,
  onSaved,
}: {
  game: AdminGame;
  days: number;
  /** First day counted, YYYY-MM-DD; without it the period is counted in hours. */
  from?: string;
  switching?: boolean;
  onSaved: () => void;
}) {
  const s = game.stats;
  const wagered = Number(s.wagered);
  const paid = Number(s.paid);
  const profit = wagered - paid;
  const Own = GAME_SETTINGS[game.id];

  const [enabled, setEnabled] = useState(game.is_enabled);
  const [edge, setEdge] = useState(toPercent(Number(game.house_edge)));
  const [minBet, setMinBet] = useState(String(game.min_bet));
  const [maxBet, setMaxBet] = useState(String(game.max_bet));
  const [own, setOwn] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const edgeNum = Number(edge) / 100;

  async function save() {
    setSaving(true);
    setMessage("");
    try {
      await rpc("game_admin_update", {
        p_game: game.id,
        p_changes: {
          ...own,
          is_enabled: enabled,
          house_edge: edgeNum,
          min_bet: Number(minBet),
          max_bet: Number(maxBet),
        },
      });
      setMessage("Saved. New rounds use these settings.");
      onSaved();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const tiles: [string, string, string?, boolean?][] = [
    ["Rounds", fmt(Number(s.rounds))],
    ["Players", fmt(Number(s.players))],
    ["Coins bet", fmt(wagered), undefined, true],
    ["Coins paid out", fmt(paid), undefined, true],
    ["House profit", `${profit < 0 ? "−" : ""}${fmt(Math.abs(profit))}`, profit < 0 ? "text-loss" : "text-win", true],
    ["Actual payout rate", wagered ? pct(paid / wagered) : "—"],
    ["Players won", Number(s.rounds) ? pct(Number(s.won) / Number(s.rounds)) : "—"],
    ["Biggest win", fmt(Number(s.biggest_win)), undefined, true],
  ];

  return (
    <section id={game.id} className="card scroll-mt-24 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{game.name}</h2>
        <span className="flex items-center gap-2">
        <Link href={`/games/${game.id}`} className="rounded-full border border-white/15 px-3 py-1 text-xs font-semibold text-muted hover:text-white">
          Open game
        </Link>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            game.is_enabled ? "bg-win/15 text-win" : "bg-loss/15 text-loss"
          }`}
        >
          {game.is_enabled ? "Open" : "Closed"}
        </span>
        </span>
      </div>

      <dl
        className={`mt-4 grid grid-cols-2 gap-3 transition-opacity sm:grid-cols-4 ${switching ? "opacity-50" : ""}`}
      >
        {tiles.map(([label, value, tone, coin]) => (
          <div key={label} className="rounded-xl border border-white/10 bg-black/25 p-3">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className={`mt-1 flex items-center gap-1.5 text-xl font-bold tabular-nums ${tone ?? ""}`}>
              {coin && <Coin className="h-5 w-5" />}
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs text-muted">
        {days > 1 ? `Last ${days} days` : from ? "Today" : "Last 24 hours"}. Over few rounds the actual
        payout rate swings a lot; it moves towards {pct(1 - Number(game.house_edge))}
        {" "}as rounds add up.
      </p>

      <div className="mt-6 grid gap-5 border-t border-white/10 pt-5 lg:grid-cols-2">
        <div className="space-y-4">
          <h3 className="font-semibold">Win and loss</h3>
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>
              Game open
              <span className="block text-xs text-muted">
                Closed stops new rounds; rounds in progress finish.
              </span>
            </span>
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="h-5 w-5 accent-[#ffc83d]"
            />
          </label>
          <label className="block text-sm">
            House edge (%)
            <span className="block text-xs text-muted">
              Share of all bets the house keeps on average. 0 – 50.
            </span>
            <input
              type="number"
              min={0}
              max={50}
              step={0.5}
              value={edge}
              onChange={(e) => setEdge(e.target.value)}
              className={field}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              Minimum bet
              <input
                type="number"
                min={1}
                value={minBet}
                onChange={(e) => setMinBet(e.target.value)}
                className={field}
              />
            </label>
            <label className="block text-sm">
              Maximum bet
              <input
                type="number"
                min={1}
                value={maxBet}
                onChange={(e) => setMaxBet(e.target.value)}
                className={field}
              />
            </label>
          </div>
        </div>

        {Own && (
          <Own
            config={game.config}
            edge={edgeNum}
            onEdge={(e) => setEdge(toPercent(e))}
            maxBet={Number(maxBet)}
            onChange={(changes) => setOwn((o) => ({ ...o, ...changes }))}
          />
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-white/10 pt-5">
        <button type="button" onClick={save} disabled={saving} className="btn-primary">
          {saving ? "Saving…" : "Save settings"}
        </button>
        {message && <p className="text-sm text-muted">{message}</p>}
      </div>
    </section>
  );
}
