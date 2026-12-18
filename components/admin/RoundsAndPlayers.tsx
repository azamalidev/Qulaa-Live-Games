import Avatar from "@/components/Avatar";
import { Coin } from "@/components/Icons";
import type { RecentRound, TopPlayer } from "@/lib/admin";
import { fmt } from "@/lib/format";
import { describeRound, getGame } from "@/lib/games/registry";

/** Latest finished rounds from every game. */
export function LatestRounds({ rounds }: { rounds: RecentRound[] }) {
  return (
    <section className="card overflow-hidden">
      <h2 className="p-5 pb-3 font-semibold">Latest rounds</h2>
      <div className="overflow-x-auto">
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
    </section>
  );
}

/** Players with the biggest net gain in the chosen period. */
export function TopPlayers({ players }: { players: TopPlayer[] }) {
  return (
    <section className="card p-5">
      <h2 className="font-semibold">Players with the biggest gains</h2>
      <p className="mb-2 text-xs text-muted">Net coins, chosen period</p>
      <ul className="divide-y divide-white/10 text-sm">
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
      {players.length === 0 && <p className="py-4 text-sm text-muted">No players yet.</p>}
    </section>
  );
}
