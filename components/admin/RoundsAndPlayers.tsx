"use client";

import Avatar from "@/components/Avatar";
import { Coin } from "@/components/Icons";
import { adminApi, type RecentRound, type TopPlayer } from "@/lib/admin";
import { fmt } from "@/lib/format";
import { describeRound, getGame } from "@/lib/games/registry";
import { usePages } from "@/lib/usePages";
import Pager from "./Pager";

interface ListProps<T> {
  days: number;
  /** Changes when the dashboard loads new data; the page then loads again. */
  refresh: unknown;
  /** Shown while the server has no pages for this list yet. */
  fallback: T[];
}

/** Finished rounds from every game in the chosen period, newest first. */
export function LatestRounds({ days, refresh, fallback }: ListProps<RecentRound>) {
  const list = usePages(adminApi.rounds, days, refresh, fallback);
  const rounds = list.rows;
  return (
    <section className="card overflow-hidden">
      <h2 className="p-5 pb-3 font-semibold">Latest rounds</h2>
      <div className={`overflow-x-auto transition-opacity ${list.busy ? "opacity-60" : ""}`}>
        <table className="w-full min-w-[760px] text-sm">
          <thead className="text-left text-xs text-muted">
            <tr>
              {["Time", "Game", "Player", "Bet", "Details", "Result"].map((h) => (
                <th key={h} className="px-5 py-2 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10 tabular-nums">
            {rounds.map((r) => {
              const net = Number(r.payout) - Number(r.bet);
              const { title, detail } = describeRound(r);
              return (
                <tr key={r.id}>
                  <td className="whitespace-nowrap px-5 py-2 text-muted">
                    {new Date(r.created_at).toLocaleString()}
                  </td>
                  <td className="whitespace-nowrap px-5 py-2">
                    {getGame(r.game_id)?.name ?? r.game_id}
                  </td>
                  <td className="px-5 py-2">
                    <div className="flex items-center gap-2.5">
                      <Avatar src={r.player_photo} name={r.player} className="h-8 w-8" />
                      <div className="leading-tight">
                        {r.player ?? "—"}
                        {r.player_display_id && (
                          <span className="block text-xs text-muted">{r.player_display_id}</span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-2">
                    <span className="inline-flex items-center gap-1">
                      <Coin className="h-3.5 w-3.5" />
                      {fmt(Number(r.bet))}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-5 py-2 leading-tight">
                    {title}
                    {detail && <span className="block text-xs text-muted">{detail}</span>}
                  </td>
                  <td
                    className={`whitespace-nowrap px-5 py-2 font-medium ${
                      net < 0 ? "text-loss" : "text-win"
                    }`}
                  >
                    {net < 0 ? "−" : "+"}
                    {fmt(Math.abs(net))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rounds.length === 0 && <p className="p-5 text-sm text-muted">No rounds yet.</p>}
      </div>
      {list.error && (
        <p role="alert" className="px-5 pb-3 text-sm text-[#ff97a2]">
          {list.error}
        </p>
      )}
      <Pager label="Latest rounds" page={list.page} total={list.total} onPage={list.setPage} />
    </section>
  );
}

/** Players with the biggest net gain in the chosen period. */
export function TopPlayers({ days, refresh, fallback }: ListProps<TopPlayer>) {
  const list = usePages(adminApi.players, days, refresh, fallback);
  const players = list.rows;
  return (
    <section className="card overflow-hidden">
      <h2 className="px-5 pt-5 font-semibold">Players with the biggest gains</h2>
      <p className="mb-2 px-5 text-xs text-muted">Net coins, chosen period</p>
      <ul
        className={`divide-y divide-white/10 px-5 pb-3 text-sm transition-opacity ${
          list.busy ? "opacity-60" : ""
        }`}
      >
        {players.map((p) => (
          <li key={p.user_id} className="flex items-center gap-3 py-2">
            <Avatar src={p.player_photo} name={p.player} />
            <span className="min-w-0 flex-1 truncate">
              {p.player ?? "—"}
              {p.player_display_id && <span className="text-muted"> · {p.player_display_id}</span>}
              <span className="block text-xs text-muted">
                {fmt(Number(p.rounds))} rounds · {fmt(Number(p.wagered))} bet
              </span>
            </span>
            <span
              className={`flex shrink-0 items-center gap-1 font-semibold tabular-nums ${
                Number(p.net) < 0 ? "text-loss" : "text-win"
              }`}
            >
              <Coin className="h-3.5 w-3.5" />
              {Number(p.net) < 0 ? "−" : "+"}
              {fmt(Math.abs(Number(p.net)))}
            </span>
          </li>
        ))}
      </ul>
      {players.length === 0 && <p className="px-5 pb-5 text-sm text-muted">No players yet.</p>}
      {list.error && (
        <p role="alert" className="px-5 pb-3 text-sm text-[#ff97a2]">
          {list.error}
        </p>
      )}
      <Pager label="Players" page={list.page} total={list.total} onPage={list.setPage} />
    </section>
  );
}
