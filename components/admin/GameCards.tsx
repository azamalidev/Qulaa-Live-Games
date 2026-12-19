"use client";

import { useState } from "react";
import GamePicture from "@/components/game/GamePicture";
import { adminApi } from "@/lib/admin";
import { ALL_GAMES, GAMES } from "@/lib/games/registry";
import { useGameStore } from "@/lib/store";
import type { AdminGame } from "./GamePanel";

/** A card for every game on the site, with a switch to show or hide it. */
export default function GameCards({
  games,
  onSettings,
}: {
  games: AdminGame[];
  onSettings: () => void;
}) {
  const hidden = useGameStore((s) => s.hiddenGames);
  const ready = useGameStore((s) => s.canHideGames);
  const setHidden = useGameStore((s) => s.setHiddenGames);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState("");

  const allOn = !hidden.includes(ALL_GAMES);

  async function toggle(id: string, visible: boolean) {
    setSaving(id);
    setError("");
    try {
      setHidden(await adminApi.setVisible(id, visible));
    } catch (e) {
      setError((e as Error).message);
    }
    setSaving(null);
  }

  return (
    <section>
      {!ready && (
        <p role="status" className="mb-4 rounded-xl border border-gold/50 bg-gold/10 p-4 text-sm">
          The switches are locked until the database is updated. Run
          20261219_game_visibility.sql once in Supabase → SQL Editor; they unlock by
          themselves a few seconds later.
        </p>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={allOn}
        aria-label="All games on for players"
        disabled={!ready || saving !== null}
        onClick={() => toggle(ALL_GAMES, !allOn)}
        className={`mb-5 flex w-full items-center justify-between gap-5 rounded-2xl border p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:p-5 ${
          allOn ? "border-white/15 bg-black/30" : "border-loss bg-loss/20"
        }`}
      >
        <span>
          <span className="block font-semibold sm:text-lg">
            {saving === ALL_GAMES ? "Saving…" : allOn ? "All games are on" : "All games are off"}
          </span>
          <span className="mt-0.5 block text-sm text-[#d9cdf5]">
            {allOn
              ? "Turn off to stop every game at once. Players then see a maintenance notice."
              : "Players see “Games are under maintenance” and cannot open any game. The switches below keep their settings."}
          </span>
        </span>
        <SwitchMark on={allOn} />
      </button>

      <div
        className={`grid grid-cols-2 gap-3 transition-opacity sm:gap-5 xl:grid-cols-4 ${allOn ? "" : "opacity-50"}`}
      >
        {GAMES.map((g) => {
          const row = games.find((x) => x.id === g.id);
          const live = g.status === "live" && row;
          const visible = !hidden.includes(g.id);
          return (
            <div key={g.id} className="card flex flex-col overflow-hidden">
              <div
                className={`grid h-28 place-items-center bg-gradient-to-br transition sm:h-32 ${g.tile} ${
                  visible ? "" : "opacity-40 grayscale"
                }`}
              >
                <GamePicture game={g} className="h-16 w-16 sm:h-20 sm:w-20" />
              </div>
              <div className="flex flex-1 flex-col p-3 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <h2 className="text-sm font-semibold sm:text-base">{g.name}</h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      !live
                        ? "bg-white/10 text-muted"
                        : row.is_enabled
                          ? "bg-win/15 text-win"
                          : "bg-loss/15 text-[#ff97a2]"
                    }`}
                  >
                    {!live ? "Coming soon" : row.is_enabled ? "Open" : "Closed"}
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={visible}
                  aria-label={`Show ${g.name} to players`}
                  disabled={!ready || saving !== null}
                  onClick={() => toggle(g.id, !visible)}
                  className="mt-3 flex min-h-11 items-center justify-between gap-2 border-t border-white/10 pt-3 text-left text-sm disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span className={visible ? "" : "text-muted"}>
                    {saving === g.id ? "Saving…" : visible ? "Shown to players" : "Hidden"}
                  </span>
                  <SwitchMark on={visible} />
                </button>
                {live && (
                  <button
                    type="button"
                    onClick={onSettings}
                    className="mt-1 h-11 self-start text-sm font-semibold text-gold hover:underline"
                  >
                    Open settings
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-[#ff97a2]">
          {error}
        </p>
      )}
      {ready && (
        <p className="mt-3 text-xs text-muted">
          Hidden games disappear from the players&apos; site within about 15 seconds. Rounds in
          progress finish.
        </p>
      )}
    </section>
  );
}

/** The sliding part of a switch; the button around it has the role and label. */
function SwitchMark({ on }: { on: boolean }) {
  return (
    <span
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on ? "bg-win" : "bg-white/20"}`}
    >
      <span
        className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
          on ? "translate-x-5" : ""
        }`}
      />
    </span>
  );
}
