import type { Round } from "@/lib/store";
import { fmt } from "@/lib/format";

export default function RoundList({ rounds }: { rounds: Round[] }) {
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
        return (
          <li key={r.id} className="flex items-center justify-between py-3">
            <div>
              <div className="text-sm font-medium">
                {r.cashout === null
                  ? "Crashed"
                  : `Cashed out at ${r.cashout.toFixed(2)}x`}
              </div>
              <div className="text-xs text-muted">
                Bet {fmt(r.bet)} · Crash point {r.crash.toFixed(2)}x
              </div>
            </div>
            <div
              className={`text-sm font-semibold tabular-nums ${net < 0 ? "text-loss" : "text-win"}`}
            >
              {net < 0 ? "−" : "+"}
              {fmt(Math.abs(net))}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
