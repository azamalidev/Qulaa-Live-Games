"use client";

import Link from "next/link";
import { useState } from "react";
import AdminFrame from "@/components/admin/AdminFrame";
import { BarChart, CHART, Legend, LineChart, dayLabel } from "@/components/admin/Charts";
import Pager, { PAGE_SIZE } from "@/components/admin/Pager";
import { LatestRounds, TopPlayers } from "@/components/admin/RoundsAndPlayers";
import { Coin } from "@/components/Icons";
import { adminApi, type Dashboard, type Totals } from "@/lib/admin";
import { fmt } from "@/lib/format";
import { useAdminData } from "@/lib/useAdminData";

const pct = (n: number) => `${Math.round(n * 1000) / 10}%`;
const profitOf = (t: { wagered: number; paid: number }) => t.wagered - t.paid;
const signed = (n: number) => `${n < 0 ? "−" : ""}${fmt(Math.abs(n))}`;

const loadAll = async (days: number) => {
  const [dash, overview] = await Promise.all([adminApi.dashboard(days), adminApi.overview(days)]);
  return { dash, overview };
};

/** Admin home: the whole games portal at a glance, with charts. */
export default function AdminDashboard() {
  const [days, setDays] = useState(7);
  const { data, error, switching, updatedAt } = useAdminData(loadAll, days);
  const dash = data?.dash;
  const overview = data?.overview;
  // dash.from is a date in this browser's time zone.
  const start = dash ? new Date(`${dash.from}T00:00:00`) : null;
  const recent = overview?.recent.filter((r) => !start || new Date(r.created_at) >= start);

  return (
    <AdminFrame
      title="Dashboard"
      subtitle="The games portal at a glance. Coins here are the same coins as in the app."
      days={days}
      onDays={setDays}
      switching={switching}
      updatedAt={updatedAt}
    >
      {error && (
        <p role="alert" className="card p-4 text-sm text-[#ff97a2]">
          {error}
        </p>
      )}
      {!dash && !error && <p className="card p-8 text-center text-muted">Loading…</p>}
      {dash && (
        <>
          <RightNow dash={dash} />
          <div className={`space-y-5 transition-opacity ${switching ? "opacity-50" : ""}`}>
          <Kpis cur={dash.current} prev={dash.previous} days={dash.days} />
          <ChartsSection dash={dash} />
          <GamesTable dash={dash} />
          </div>
        </>
      )}
      {overview && recent && (
        <div className={`space-y-5 transition-opacity ${switching ? "opacity-50" : ""}`}>
          <LatestRounds days={days} refresh={updatedAt} fallback={recent} />
          <TopPlayers days={days} refresh={updatedAt} fallback={overview.top_players} />
        </div>
      )}
    </AdminFrame>
  );
}

function RightNow({ dash }: { dash: Dashboard }) {
  const p = dash.portal;
  const items: [string, number][] = [
    ["Registered users", p.users],
    ["Have ever played", p.players_ever],
    ["Players today", p.players_today],
    ["Rounds today", p.rounds_today],
    ["In play now", p.in_play_now],
  ];
  return (
    <section className="card grid grid-cols-2 gap-px overflow-hidden p-0 sm:grid-cols-5">
      {items.map(([label, value]) => (
        <div key={label} className="bg-black/20 p-4">
          <div className="text-xs text-muted">{label}</div>
          <div className="mt-1 flex items-center gap-2 text-xl font-bold tabular-nums">
            {label === "In play now" && value > 0 && (
              <span className="h-2 w-2 animate-pulse rounded-full bg-win" aria-hidden />
            )}
            {fmt(value)}
          </div>
        </div>
      ))}
    </section>
  );
}

function Delta({ cur, prev, days }: { cur: number; prev: number; days: number }) {
  const vs = days === 1 ? "yesterday" : `previous ${days} days`;
  if (!prev) return <span className="text-xs text-muted">Nothing to compare yet</span>;
  const change = (cur - prev) / Math.abs(prev);
  const arrow = change > 0 ? "▲" : change < 0 ? "▼" : "•";
  return (
    <span className="text-xs text-muted">
      <span aria-hidden>{arrow}</span> {pct(Math.abs(change))} vs {vs}
    </span>
  );
}

function Kpis({ cur, prev, days }: { cur: Totals; prev: Totals; days: number }) {
  const profit = profitOf(cur);
  const tiles: { label: string; value: string; c: number; p: number; coin?: boolean; tone?: string }[] = [
    { label: "Coins bet", value: fmt(cur.wagered), c: cur.wagered, p: prev.wagered, coin: true },
    { label: "Coins paid out", value: fmt(cur.paid), c: cur.paid, p: prev.paid, coin: true },
    {
      label: "House profit",
      value: signed(profit),
      c: profit,
      p: profitOf(prev),
      coin: true,
      tone: profit < 0 ? "text-loss" : "text-win",
    },
    { label: "Rounds", value: fmt(cur.rounds), c: cur.rounds, p: prev.rounds },
    { label: "Players", value: fmt(cur.players), c: cur.players, p: prev.players },
    {
      label: "Payout rate",
      value: cur.wagered ? pct(cur.paid / cur.wagered) : "—",
      c: cur.wagered ? cur.paid / cur.wagered : 0,
      p: prev.wagered ? prev.paid / prev.wagered : 0,
    },
  ];
  return (
    <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      {tiles.map((t) => (
        <div key={t.label} className="card p-4">
          <div className="text-xs text-muted">{t.label}</div>
          <div className={`mt-1 flex items-center gap-1.5 text-2xl font-bold tabular-nums ${t.tone ?? ""}`}>
            {t.coin && <Coin className="h-5 w-5" />}
            {t.value}
          </div>
          <div className="mt-1">
            <Delta cur={t.c} prev={t.p} days={days} />
          </div>
        </div>
      ))}
    </section>
  );
}

function ChartsSection({ dash }: { dash: Dashboard }) {
  const [table, setTable] = useState(false);
  const daily = dash.daily;
  const [dayPage, setDayPage] = useState(0);
  // A shorter period may have fewer pages than the one before.
  const page = Math.min(dayPage, Math.max(0, Math.ceil(daily.length / PAGE_SIZE) - 1));
  const days = daily.map((d) => d.day);
  const profit = daily.map(profitOf);
  const range = `${dayLabel(dash.from)} – ${dayLabel(dash.to)}`;

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">
          Daily trend <span className="text-sm font-normal text-muted">· {range}</span>
        </h2>
        <button
          type="button"
          onClick={() => setTable((t) => !t)}
          className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-muted hover:text-white"
        >
          {table ? "Show charts" : "Show as table"}
        </button>
      </div>

      {table ? (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm tabular-nums">
            <thead className="text-left text-xs text-muted">
              <tr>
                {["Day", "Rounds", "Players", "Coins bet", "Paid out", "House profit"].map((h) => (
                  <th key={h} className="px-5 py-2 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {[...daily].reverse().slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((d) => (
                <tr key={d.day}>
                  <td className="px-5 py-2 text-muted">{dayLabel(d.day, true)}</td>
                  <td className="px-5 py-2">{fmt(d.rounds)}</td>
                  <td className="px-5 py-2">{fmt(d.players)}</td>
                  <td className="px-5 py-2">{fmt(d.wagered)}</td>
                  <td className="px-5 py-2">{fmt(d.paid)}</td>
                  <td className={`px-5 py-2 font-medium ${profitOf(d) < 0 ? "text-loss" : "text-win"}`}>
                    {signed(profitOf(d))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <Pager label="Days" page={page} total={daily.length} onPage={setDayPage} />
        </div>
      ) : (
        <>
          <div className="card p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Coins bet and paid out</h3>
              <Legend
                items={[
                  { label: "Coins bet", color: CHART.blue },
                  { label: "Coins paid out", color: CHART.orange },
                ]}
              />
            </div>
            <LineChart
              days={days}
              label="Coins bet and coins paid out per day"
              series={[
                { key: "wagered", label: "Coins bet", color: CHART.blue, values: daily.map((d) => d.wagered) },
                { key: "paid", label: "Coins paid out", color: CHART.orange, values: daily.map((d) => d.paid) },
              ]}
            />
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="card p-5">
              <div className="mb-3">
                <h3 className="text-sm font-semibold">House profit per day</h3>
                <p className="text-xs text-muted">
                  Above the line: the house kept coins. Below: players won more than they bet.
                </p>
              </div>
              <BarChart
                days={days}
                values={profit}
                color={CHART.blue}
                negColor={CHART.red}
                valueLabel="House profit"
                label="House profit per day"
                rows={(i) => [
                  ["Coins bet", fmt(daily[i].wagered)],
                  ["Paid out", fmt(daily[i].paid)],
                ]}
              />
            </div>
            <div className="card p-5">
              <div className="mb-3">
                <h3 className="text-sm font-semibold">Rounds per day</h3>
                <p className="text-xs text-muted">Hover a day for how many players took part.</p>
              </div>
              <BarChart
                days={days}
                values={daily.map((d) => d.rounds)}
                color={CHART.blue}
                valueLabel="Rounds"
                label="Rounds played per day"
                rows={(i) => [["Players", fmt(daily[i].players)]]}
              />
            </div>
          </div>
        </>
      )}
    </section>
  );
}

function GamesTable({ dash }: { dash: Dashboard }) {
  const [gamePage, setGamePage] = useState(0);
  const page = Math.min(gamePage, Math.max(0, Math.ceil(dash.by_game.length / PAGE_SIZE) - 1));
  return (
    <section className="card overflow-hidden">
      <div className="flex items-center justify-between p-5 pb-3">
        <h2 className="font-semibold">Games</h2>
        <Link href="/admin/games" className="text-sm font-semibold text-gold hover:underline">
          Manage games
        </Link>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm tabular-nums">
          <thead className="text-left text-xs text-muted">
            <tr>
              {["Game", "Status", "Rounds", "Players", "Coins bet", "Paid out", "House profit", "Payout rate", "Target"].map(
                (h) => (
                  <th key={h} className="px-5 py-2 font-medium">
                    {h}
                  </th>
                )
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {dash.by_game.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((g) => {
              const profit = profitOf(g);
              return (
                <tr key={g.id}>
                  <td className="px-5 py-2 font-medium">
                    <Link href={`/admin/games#${g.id}`} className="hover:text-gold">
                      {g.name}
                    </Link>
                  </td>
                  <td className="px-5 py-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        g.is_enabled ? "bg-win/15 text-win" : "bg-loss/15 text-loss"
                      }`}
                    >
                      {g.is_enabled ? "Open" : "Closed"}
                    </span>
                  </td>
                  <td className="px-5 py-2">{fmt(g.rounds)}</td>
                  <td className="px-5 py-2">{fmt(g.players)}</td>
                  <td className="px-5 py-2">{fmt(g.wagered)}</td>
                  <td className="px-5 py-2">{fmt(g.paid)}</td>
                  <td className={`px-5 py-2 font-medium ${profit < 0 ? "text-loss" : "text-win"}`}>
                    {signed(profit)}
                  </td>
                  <td className="px-5 py-2">{g.wagered ? pct(g.paid / g.wagered) : "—"}</td>
                  <td className="px-5 py-2 text-muted">{pct(1 - g.house_edge)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Pager label="Games" page={page} total={dash.by_game.length} onPage={setGamePage} />
    </section>
  );
}
