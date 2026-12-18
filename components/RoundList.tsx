import type { AnyRound } from "@/lib/game";
import { fmt } from "@/lib/format";
import { describeRound, getGame } from "@/lib/games/registry";
import { Coin } from "./Icons";

/** Finished rounds from any game. `showGame` adds the game's name. */
export default function RoundList({
  rounds,
  showGame = false,
}: {
  rounds: AnyRound[];
  showGame?: boolean;
}) {
  if (!rounds.length) {
    return (
      <p className="py-8 text-center text-sm text-muted">
        No rounds yet. Your results will appear here.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-white/10">
      {rounds.map((r) => {
        const net = r.payout - r.bet;
        const { title, detail } = describeRound(r);
        const game = showGame ? getGame(r.game_id)?.name : null;
        return (
          <li key={r.id} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <div className="text-sm font-medium">
                {game && <span className="text-muted">{game} · </span>}
                {title}
              </div>
              <div className="text-xs text-muted">
                Bet {fmt(r.bet)}
                {detail && ` · ${detail}`} · {new Date(r.created_at).toLocaleString()}
              </div>
            </div>
            <div
              className={`flex shrink-0 items-center gap-1 text-sm font-semibold tabular-nums ${net < 0 ? "text-loss" : "text-win"}`}
            >
              <Coin className="h-4 w-4" />
              {net < 0 ? "−" : "+"}
              {fmt(Math.abs(net))}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
