"use client";

import { useState } from "react";
import { fmt } from "@/lib/format";
import { riskOrder, winChance, type RocketConfig } from "@/lib/games/rocket";
import type { GameSettingsProps } from "./gameSettings";

const pct = (n: number) => `${Math.round(n * 1000) / 10}%`;
const field =
  "mt-1 w-full rounded-xl border border-white/15 bg-black/35 px-3 py-2 text-sm text-white outline-none focus:border-gold";

/** Rocket Crash's own admin settings: odds at the chosen edge and risk levels. */
export default function RocketSettings({
  config,
  edge,
  maxBet,
  onChange,
}: GameSettingsProps<RocketConfig>) {
  const [risks, setRisks] = useState(config.risks);

  function update(next: RocketConfig["risks"]) {
    setRisks(next);
    onChange({ risks: next });
  }

  return (
    <div className="space-y-4">
      {edge >= 0 && edge <= 0.5 && (
        <div>
          <h3 className="font-semibold">Odds at this edge</h3>
          <table className="mt-2 w-full text-sm tabular-nums">
            <thead className="text-left text-xs text-muted">
              <tr>
                <th className="py-1 font-medium">Cash out at</th>
                <th className="py-1 font-medium">Players win</th>
                <th className="py-1 font-medium">Instant crash</th>
              </tr>
            </thead>
            <tbody>
              {[1.5, 2, 5, 10].map((m, i) => (
                <tr key={m} className="border-t border-white/10">
                  <td className="py-1">{m}x</td>
                  <td className="py-1">{pct(winChance(m, edge))}</td>
                  <td className="py-1 text-muted">{i === 0 ? pct(edge) : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h3 className="font-semibold">Risk levels</h3>
      <p className="text-xs text-muted">
        Speed changes how fast the multiplier climbs. The top multiplier is
        where the game cashes out for the player, so it caps the largest
        payout: maximum bet × top multiplier. Neither changes the odds.
      </p>
      {riskOrder(risks).map((key) => [key, risks[key]] as const).map(([key, r]) => (
        <div key={key} className="grid grid-cols-[90px_1fr_1fr] items-end gap-3">
          <span className="pb-2.5 text-sm font-medium">{r.label}</span>
          <label className="block text-xs text-muted">
            Speed
            <input
              type="number"
              step={0.001}
              min={0.005}
              max={0.5}
              value={r.pace}
              onChange={(e) => update({ ...risks, [key]: { ...r, pace: Number(e.target.value) } })}
              className={field}
            />
          </label>
          <label className="block text-xs text-muted">
            Top multiplier
            <input
              type="number"
              min={1.5}
              value={r.max}
              onChange={(e) => update({ ...risks, [key]: { ...r, max: Number(e.target.value) } })}
              className={field}
            />
          </label>
        </div>
      ))}
      <p className="text-xs text-muted">
        Largest possible payout now:{" "}
        {fmt(maxBet * Math.max(...Object.values(risks).map((r) => r.max)))} coins.
      </p>
    </div>
  );
}
