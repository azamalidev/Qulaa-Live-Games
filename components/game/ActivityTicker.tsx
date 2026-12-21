"use client";

import { useEffect, useState } from "react";
import { fmt } from "@/lib/format";
import { rpc } from "@/lib/game";
import { Coin } from "../Icons";

const REFRESH_MS = 20_000;
const SHOW_MS = 4000;

interface Activity {
  rounds_24h: number;
  wins: { id: string; name: string | null; mult: number; payout: number; seconds_ago: number }[];
}

const ago = (s: number) =>
  s < 60 ? "just now" : s < 3600 ? `${Math.floor(s / 60)}m ago` : s < 86400 ? `${Math.floor(s / 3600)}h ago` : `${Math.floor(s / 86400)}d ago`;

/**
 * Real activity, one line at a time: rounds in the last 24 hours, then the
 * latest wins and when they happened. Shows nothing when there is none, or
 * before 20261221_game_activity.sql has run.
 */
export default function ActivityTicker({ game }: { game: string }) {
  const [activity, setActivity] = useState<Activity | null>(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    let alive = true;
    const load = () => {
      if (document.hidden) return;
      rpc<Activity>("game_activity", { p_game: game })
        .then((a) => alive && setActivity(a))
        .catch(() => {}); // keep the last answer
    };
    load();
    const refresh = setInterval(load, REFRESH_MS);
    const next = setInterval(() => setStep((s) => s + 1), SHOW_MS);
    return () => {
      alive = false;
      clearInterval(refresh);
      clearInterval(next);
    };
  }, [game]);

  if (!activity) return null;
  const { rounds_24h: rounds, wins } = activity;
  const lines = [
    ...(rounds > 0
      ? [
          <span key="rounds">
            {fmt(rounds)} {rounds === 1 ? "round" : "rounds"} in the last 24 hours
          </span>,
        ]
      : []),
    ...wins.map((w) => (
      <span key={w.id} className="flex min-w-0 items-center gap-1">
        <span className="truncate font-semibold">{w.name || "A player"}</span>
        <span className="flex shrink-0 items-center gap-1">
          won <Coin className="h-3.5 w-3.5" />
          <b className="text-win">{fmt(Number(w.payout))}</b> at {Number(w.mult).toFixed(2)}x
          <span className="text-muted">· {ago(w.seconds_ago)}</span>
        </span>
      </span>
    )),
  ];
  if (!lines.length) return null;

  return (
    <div className="pointer-events-none absolute inset-x-3 top-3 flex justify-center">
      <div className="flex max-w-full items-center rounded-full bg-black/60 px-3 py-1.5 text-xs tabular-nums">
        {lines[step % lines.length]}
      </div>
    </div>
  );
}
