"use client";

import { useState } from "react";
import { fmt } from "@/lib/format";
import { riskOrder, winChance, type RocketConfig } from "@/lib/games/rocket";
import type { GameSettingsProps } from "./gameSettings";

const pct = (n: number) => `${Math.round(n * 1000) / 10}%`;
const field =
  "mt-1 w-full rounded-xl border border-white/15 bg-black/35 px-3 py-2 text-sm text-white outline-none focus:border-gold";

const MAX_EDGE = 0.5; // the limit on public.games.house_edge
const TARGETS = [1.5, 2, 3, 5, 10];

/**
 * The house edge, set as "how many of 100 games players win". That number only
 * means something for a given cash-out point, so the admin picks one. It is
 * another way to type the same setting: chance of reaching m = (1 - edge) / m.
 */
function WinsPer100({ edge, onEdge }: { edge: number; onEdge: (e: number) => void }) {
  const [target, setTarget] = useState(2);
  /** What is being typed; null shows the number for the current edge. */
  const [draft, setDraft] = useState<string | null>(null);

  const least = Math.ceil((1 - MAX_EDGE) * 1000 / target) / 10;
  const most = Math.floor(1000 / target) / 10;
  const valid = edge >= 0 && edge <= MAX_EDGE;
  const wins = Math.round(winChance(target, edge) * 1000) / 10;
  const typed = Number(draft);
  const outside = draft !== null && (draft === "" || !(typed >= least && typed <= most));

  function type(text: string) {
    setDraft(text);
    const n = Number(text);
    if (text !== "" && n >= least && n <= most) {
      onEdge(Math.min(MAX_EDGE, Math.max(0, 1 - (n / 100) * target)));
    }
  }

  return (
    <div>
      <h3 className="font-semibold">Win probability</h3>
      <div className="mt-2 grid grid-cols-2 items-end gap-3">
        <label className="block text-sm">
          Games won out of 100
          <input
            type="number"
            min={least}
            max={most}
            step={1}
            value={draft ?? (valid ? wins : "")}
            onChange={(e) => type(e.target.value)}
            onBlur={() => setDraft(null)}
            aria-invalid={outside}
            aria-describedby="wins-note"
            className={field}
          />
        </label>
        <label className="block text-sm">
          When cashing out at
          <select
            value={target}
            onChange={(e) => {
              setTarget(Number(e.target.value));
              setDraft(null);
            }}
            className={field}
          >
            {TARGETS.map((m) => (
              <option key={m} value={m} className="bg-surface">
                {m}x
              </option>
            ))}
          </select>
        </label>
      </div>
      <p id="wins-note" className={`mt-2 text-xs ${outside ? "text-[#ff97a2]" : "text-muted"}`}>
        {outside
          ? `At ${target}x this can be ${least} to ${most}. More would pay players more than they bet; less would pass the 50% house edge limit.`
          : valid
            ? `On average ${wins} of 100 games win and ${Math.round((100 - wins) * 10) / 10} lose. The game keeps ${pct(edge)} of all bets. This also sets the house edge.`
            : "Enter a house edge from 0 to 50 first."}
      </p>
    </div>
  );
}

/** Rocket Crash's own admin settings: odds at the chosen edge and risk levels. */
export default function RocketSettings({
  config,
  edge,
  onEdge,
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
      <WinsPer100 edge={edge} onEdge={onEdge} />

      {edge >= 0 && edge <= MAX_EDGE && (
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
