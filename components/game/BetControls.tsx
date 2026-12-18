"use client";

import { Coin } from "../Icons";

/** Bet sizes the − and + buttons step through, clipped to the game's limits. */
export const BET_STEPS = [10, 20, 50, 100, 250, 500, 1000, 2500, 5000, 10000];
export const QUICK_BETS = [10, 50, 100, 500];

/**
 * The bet box every game shares: − / amount / + and quick amounts.
 * Clamping to min and max is shown here; the server enforces it.
 */
export default function BetControls({
  bet,
  onChange,
  min,
  max,
  balance,
  disabled = false,
  steps = BET_STEPS,
  quick = QUICK_BETS,
}: {
  bet: number;
  onChange: (bet: number) => void;
  min: number;
  max: number;
  balance: number;
  disabled?: boolean;
  steps?: number[];
  quick?: number[];
}) {
  const allowed = steps.filter((s) => s >= min && s <= max);
  const lower = [...allowed].reverse().find((s) => s < bet);
  const higher = allowed.find((s) => s > bet);

  return (
    <>
      <div className="grid shrink-0 grid-cols-[72px_1fr_72px] overflow-hidden rounded-xl border border-white/40 bg-black/45">
        <button
          type="button"
          aria-label="Decrease bet"
          disabled={disabled || lower === undefined}
          onClick={() => lower !== undefined && onChange(lower)}
          className="h-12 bg-gradient-to-b from-[#274c90] to-[#162f60] text-2xl font-bold hover:brightness-125 disabled:opacity-50"
        >
          −
        </button>
        <label className="flex min-w-0 items-center justify-center gap-2">
          <Coin className="h-6 w-6" />
          <input
            type="number"
            inputMode="numeric"
            min={min}
            max={max}
            aria-label="Bet amount"
            value={bet || ""}
            disabled={disabled}
            onChange={(e) => onChange(Math.floor(Number(e.target.value)))}
            className="w-full min-w-0 max-w-[7ch] bg-transparent text-center text-xl font-bold outline-none"
          />
        </label>
        <button
          type="button"
          aria-label="Increase bet"
          disabled={disabled || higher === undefined}
          onClick={() => higher !== undefined && onChange(higher)}
          className="h-12 bg-gradient-to-b from-[#27930f] to-[#166105] text-2xl font-bold hover:brightness-125 disabled:opacity-50"
        >
          +
        </button>
      </div>

      <div className="hidden shrink-0 grid-cols-4 gap-2 md:grid">
        {quick.map((amount) => (
          <button
            key={amount}
            type="button"
            disabled={disabled || amount > balance || amount < min || amount > max}
            onClick={() => onChange(amount)}
            className={`rounded-lg border py-1.5 text-sm font-semibold tabular-nums transition-colors disabled:opacity-40 ${
              bet === amount
                ? "border-gold bg-gold/15 text-gold"
                : "border-white/15 bg-white/10 hover:bg-white/20"
            }`}
          >
            <span className="inline-flex items-center gap-1">
              <Coin className="h-3.5 w-3.5" />
              {amount}
            </span>
          </button>
        ))}
      </div>
    </>
  );
}
