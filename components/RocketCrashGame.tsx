"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  IGNITION_MS,
  MIN_CASHOUT,
  RISKS,
  RTP,
  genCrashPoint,
  multiplierAt,
  winChance,
  type Risk,
} from "@/lib/crash";
import { fmt } from "@/lib/format";
import { sound } from "@/lib/sound";
import { useGameStore } from "@/lib/store";
import { Icon, type IconName } from "./Icons";
import RocketStage, { type Flight, type Phase } from "./RocketStage";
import RoundList from "./RoundList";
import Sheet from "./Sheet";

const BET_STEPS = [10, 20, 50, 100, 250, 500, 1000, 2500, 5000, 10000];
const QUICK_BETS = [10, 50, 100, 500];
const REPLAY_DELAY_MS = 1200;
const pct = (n: number) => `${Math.round(n * 1000) / 10}%`;
const floor2 = (n: number) => Math.floor(n * 100 + 1e-6) / 100;

interface ActiveRound {
  bet: number;
  crash: number;
  /** Cash out automatically here: the player's target or the risk maximum. */
  target: number;
  pace: number;
  /** Lift-off time, after the engines ignite */
  start: number;
}

export default function RocketCrashGame() {
  const balance = useGameStore((s) => s.balance);
  const rounds = useGameStore((s) => s.rounds);
  const deduct = useGameStore((s) => s.deduct);
  const settle = useGameStore((s) => s.settle);

  const [phase, setPhase] = useState<Phase>("idle");
  const [mult, setMult] = useState(1);
  const [bet, setBet] = useState(50);
  const [risk, setRisk] = useState<Risk>("medium");
  const [autoOn, setAutoOn] = useState(false);
  const [autoAt, setAutoAt] = useState("2.00");
  const [payout, setPayout] = useState(0);
  const [error, setError] = useState("");
  const [coolingDown, setCoolingDown] = useState(false);
  const [sheet, setSheet] = useState<"auto" | "rounds" | "rules" | null>(null);

  const flight = useRef<Flight>({ phase: "idle", mult: 1, since: 0 });
  const round = useRef<ActiveRound | null>(null);
  const raf = useRef(0);
  const leaving = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const launching = phase === "launching";
  const flying = launching || phase === "flying";

  /** End the active round; `cashout` is null when the rocket crashed. */
  const finish = useCallback(
    (cashout: number | null) => {
      const r = round.current;
      if (!r) return;
      round.current = null;
      cancelAnimationFrame(raf.current);
      sound.stopEngine();
      if (cashout !== null) sound.win();
      else if (!leaving.current) sound.crash();

      const won = cashout === null ? 0 : floor2(r.bet * cashout);
      const endMult = cashout ?? r.crash;
      const endPhase: Phase = cashout === null ? "crashed" : "won";
      settle({ bet: r.bet, crash: r.crash, cashout, payout: won });
      flight.current = {
        phase: endPhase,
        mult: endMult,
        since: performance.now(),
      };
      setPhase(endPhase);
      setMult(endMult);
      setPayout(won);
      setCoolingDown(true);
      timer.current = setTimeout(() => setCoolingDown(false), REPLAY_DELAY_MS);
    },
    [settle]
  );

  /** Advance to the current time. Returns the multiplier, or null if over. */
  const advance = useCallback(() => {
    const r = round.current;
    if (!r) return null;
    const seconds = (performance.now() - r.start) / 1000;
    if (seconds < 0) return 1;
    const m = multiplierAt(seconds, r.pace);
    if (r.target <= r.crash && m >= r.target) {
      finish(r.target);
      return null;
    }
    if (m >= r.crash) {
      finish(null);
      return null;
    }
    return m;
  }, [finish]);

  useEffect(() => {
    leaving.current = false;
    return () => {
      // Leaving mid-flight forfeits the stake, so record it as a loss.
      leaving.current = true;
      finish(null);
      clearTimeout(timer.current);
    };
  }, [finish]);

  function play() {
    if (round.current || coolingDown) return;
    const target = autoOn ? floor2(Number(autoAt)) : Infinity;
    if (!Number.isFinite(bet) || bet < 1) {
      return setError("Enter a bet of at least 1 coin.");
    }
    if (bet > balance) return setError("Not enough coins for this bet.");
    if (!(target >= MIN_CASHOUT)) {
      return setError(`Auto cash out must be at least ${MIN_CASHOUT}x.`);
    }

    setError("");
    deduct(bet);
    const { pace, max } = RISKS[risk];
    const now = performance.now();
    const start = now + IGNITION_MS;
    round.current = {
      bet,
      crash: genCrashPoint(),
      target: Math.min(target, max),
      pace,
      start,
    };
    flight.current = { phase: "launching", mult: 1, since: now };
    setPhase("launching");
    setMult(1);

    const loop = () => {
      const m = advance();
      if (m === null) return;
      if (flight.current.phase === "launching" && performance.now() >= start) {
        flight.current = { phase: "flying", mult: m, since: start };
        setPhase("flying");
      }
      flight.current.mult = m;
      sound.engine(m);
      setMult(m);
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
  }

  function cashOut() {
    const m = advance();
    if (m !== null && floor2(m) >= MIN_CASHOUT) finish(floor2(m));
  }

  function stepBet(dir: 1 | -1) {
    const next =
      dir === 1
        ? BET_STEPS.find((s) => s > bet)
        : [...BET_STEPS].reverse().find((s) => s < bet);
    if (next) setBet(next);
  }

  const canCashOut = flying && floor2(mult) >= MIN_CASHOUT;

  // The details panel describes the auto cash-out target, or 2x when it is off.
  const goal = autoOn ? Math.min(floor2(Number(autoAt)), RISKS[risk].max) : 2;

  return (
    <main className="mx-auto max-w-6xl px-3 pb-6 md:px-4">
      {/* The whole game fits the screen; details continue below it. */}
      <div className="flex flex-col gap-3 py-3 md:grid md:h-[calc(100svh-64px)] md:max-h-[760px] md:min-h-[470px] md:grid-cols-[minmax(0,1fr)_360px] md:gap-4 md:py-4">
        <div className="flex min-h-0 flex-col gap-3">
          <div
            className="no-scrollbar flex h-7 shrink-0 items-center gap-2 overflow-x-auto"
            aria-label="Recent crash points"
          >
            {rounds.length === 0 && (
              <span className="text-xs text-muted">
                Recent crash points appear here
              </span>
            )}
            {rounds.slice(0, 14).map((r) => (
              <span
                key={r.id}
                className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold tabular-nums ${
                  r.cashout === null
                    ? "border-loss/40 bg-loss/15 text-[#ff97a2]"
                    : "border-win/40 bg-win/15 text-win"
                }`}
              >
                {r.crash.toFixed(2)}x
              </span>
            ))}
          </div>

          <div
            className={`rim relative h-[calc(100svh-390px)] min-h-[250px] overflow-hidden rounded-[28px] md:h-auto md:min-h-0 md:flex-1 ${
              flying ? "rim-fast" : ""
            }`}
          >
            <RocketStage flight={flight} />
            <div
              className="pointer-events-none absolute left-[20%] top-[9%]"
              aria-live={flying ? "off" : "polite"}
            >
              {phase === "idle" ? (
                <p className="text-lg font-semibold md:text-2xl">
                  Ready for launch
                </p>
              ) : (
                <p
                  className={`text-4xl font-bold tabular-nums md:text-6xl ${
                    phase === "crashed"
                      ? "text-loss"
                      : phase === "won"
                        ? "text-win"
                        : "text-white"
                  }`}
                >
                  {floor2(mult).toFixed(2)}x
                </p>
              )}
              {launching && (
                <p className="text-sm font-medium text-gold md:text-lg">
                  Engines on
                </p>
              )}
              {phase === "crashed" && (
                <p className="text-sm font-medium md:text-lg">Crashed</p>
              )}
              {phase === "won" && (
                <p className="text-sm font-medium md:text-lg">
                  Paid out {fmt(payout)}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 md:card md:p-4">
          <div
            role="group"
            aria-label="Risk level"
            className="grid shrink-0 grid-cols-3 gap-1.5 rounded-xl border border-white/15 bg-black/35 p-1.5"
          >
            {(Object.keys(RISKS) as Risk[]).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={risk === key}
                disabled={flying}
                onClick={() => setRisk(key)}
                className={`rounded-lg border py-2 text-sm font-semibold transition ${
                  risk === key
                    ? "border-[#8bf06d] bg-gradient-to-b from-[#27930f] to-[#166105] text-white"
                    : "border-[#4a71bd] bg-gradient-to-b from-[#274c90] to-[#162f60] text-[#dfe9fc] hover:brightness-125 disabled:opacity-50"
                }`}
              >
                {RISKS[key].label}
              </button>
            ))}
          </div>

          <div className="grid shrink-0 grid-cols-[72px_1fr_72px] overflow-hidden rounded-xl border border-white/40 bg-black/45">
            <button
              type="button"
              aria-label="Decrease bet"
              disabled={flying || bet <= BET_STEPS[0]}
              onClick={() => stepBet(-1)}
              className="h-12 bg-gradient-to-b from-[#274c90] to-[#162f60] text-2xl font-bold hover:brightness-125 disabled:opacity-50"
            >
              −
            </button>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              aria-label="Bet amount"
              value={bet || ""}
              disabled={flying}
              onChange={(e) => setBet(Math.floor(Number(e.target.value)))}
              className="min-w-0 bg-transparent text-center text-xl font-bold outline-none"
            />
            <button
              type="button"
              aria-label="Increase bet"
              disabled={flying || bet >= BET_STEPS[BET_STEPS.length - 1]}
              onClick={() => stepBet(1)}
              className="h-12 bg-gradient-to-b from-[#27930f] to-[#166105] text-2xl font-bold hover:brightness-125 disabled:opacity-50"
            >
              +
            </button>
          </div>

          <div className="hidden shrink-0 grid-cols-4 gap-2 md:grid">
            {QUICK_BETS.map((amount) => (
              <button
                key={amount}
                type="button"
                disabled={flying || amount > balance}
                onClick={() => setBet(amount)}
                className={`rounded-lg border py-1.5 text-sm font-semibold tabular-nums transition-colors disabled:opacity-40 ${
                  bet === amount
                    ? "border-gold bg-gold/15 text-gold"
                    : "border-white/15 bg-white/10 hover:bg-white/20"
                }`}
              >
                {amount}
              </button>
            ))}
          </div>

          <dl className="hidden divide-y divide-white/10 text-sm md:block">
            {[
              ["Top multiplier", `${RISKS[risk].max}x`],
              [`Chance of ${goal}x`, pct(winChance(goal))],
              [`Payout at ${goal}x`, fmt(floor2((bet || 0) * goal))],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between py-2">
                <dt className="text-muted">{label}</dt>
                <dd className="font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="relative mt-7 grid h-[76px] shrink-0 grid-cols-[1fr_1fr_124px_1fr_1fr] items-center rounded-2xl border border-white/15 bg-black/35 md:mt-auto">
            <DockButton
              icon="target"
              label={autoOn ? `Auto ${Number(autoAt)}x` : "Auto"}
              active={autoOn}
              disabled={flying}
              onClick={() => setSheet("auto")}
            />
            <DockButton
              icon="history"
              label="Rounds"
              onClick={() => setSheet("rounds")}
            />
            <div className="relative h-full">
              <button
                type="button"
                onClick={flying ? cashOut : play}
                disabled={flying ? !canCashOut : coolingDown}
                className="group absolute left-1/2 top-1/2 h-[116px] w-[116px] -translate-x-1/2 -translate-y-[58%]"
              >
                {!coolingDown && (
                  <span
                    className={`pulse-ring absolute inset-[17px] rotate-45 rounded-2xl ${
                      flying ? "bg-[#36c814]" : "bg-[#ff3b4c]"
                    }`}
                  />
                )}
                <span
                  className={`absolute inset-[17px] rotate-45 rounded-2xl border-[3px] bg-gradient-to-br shadow-[0_0_30px_rgba(0,0,0,0.5),inset_3px_3px_8px_rgba(255,255,255,0.35)] transition ${
                    flying
                      ? "border-[#b9ffa6] from-[#2b9c11] to-[#115203]"
                      : "border-[#ffc7b8] from-[#f23b45] to-[#a60f22] group-hover:brightness-110 group-disabled:brightness-50"
                  }`}
                />
                <span className="relative block font-bold leading-tight">
                  {launching ? (
                    <span className="text-sm">LAUNCH</span>
                  ) : flying ? (
                    <>
                      <span className="block text-[13px]">CASH OUT</span>
                      <span className="block text-sm tabular-nums">
                        {fmt(floor2(bet * floor2(mult)))}
                      </span>
                    </>
                  ) : (
                    <span className="text-xl">PLAY</span>
                  )}
                </span>
              </button>
            </div>
            <DockButton
              text="2×"
              label="Double"
              disabled={flying || bet < 1 || bet * 2 > balance}
              onClick={() => setBet(bet * 2)}
            />
            <DockButton
              icon="rules"
              label="Rules"
              onClick={() => setSheet("rules")}
            />
          </div>

          <p
            role="alert"
            className="min-h-5 shrink-0 text-center text-sm text-[#ff97a2]"
          >
            {error}
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 md:items-start">
        <section className="card p-5">
          <h2 className="mb-3 font-semibold">How to play</h2>
          <Rules />
        </section>
        <section className="card p-5">
          <h2 className="font-semibold">Your rounds</h2>
          <RoundList rounds={rounds.slice(0, 5)} />
        </section>
      </div>

      {sheet === "auto" && (
        <Sheet title="Auto cash out" onClose={() => setSheet(null)}>
          <p className="text-sm text-muted">
            The game cashes out for you when the rocket reaches this multiplier.
          </p>
          <label className="mt-4 block text-sm font-medium">
            Multiplier
            <input
              type="number"
              inputMode="decimal"
              min={MIN_CASHOUT}
              step="0.1"
              value={autoAt}
              onChange={(e) => setAutoAt(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-line bg-bg px-4 py-3 text-lg font-semibold outline-none focus:border-gold"
            />
          </label>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setAutoOn(false);
                setSheet(null);
              }}
            >
              Turn off
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={!(Number(autoAt) >= MIN_CASHOUT)}
              onClick={() => {
                setAutoOn(true);
                setSheet(null);
              }}
            >
              Turn on
            </button>
          </div>
        </Sheet>
      )}
      {sheet === "rounds" && (
        <Sheet title="Your rounds" onClose={() => setSheet(null)}>
          <RoundList rounds={rounds} />
        </Sheet>
      )}
      {sheet === "rules" && (
        <Sheet title="How to play" onClose={() => setSheet(null)}>
          <Rules />
        </Sheet>
      )}
    </main>
  );
}

function DockButton({
  icon,
  text,
  label,
  active = false,
  disabled,
  onClick,
}: {
  icon?: IconName;
  text?: string;
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium disabled:opacity-40 ${
        active ? "text-gold" : "text-[#e4d8fa]"
      }`}
    >
      {icon ? (
        <Icon name={icon} className="h-6 w-6" />
      ) : (
        <span className="text-lg font-bold leading-6">{text}</span>
      )}
      {label}
    </button>
  );
}

function Rules() {
  return (
    <div className="space-y-3 text-sm leading-relaxed text-muted">
      <p>
        Set your bet and press Play. Cash out while the rocket is flying to win
        your bet times the multiplier. If it crashes first, you lose the bet.
      </p>
      <p>
        Risk sets the speed and the top multiplier:{" "}
        {Object.values(RISKS)
          .map((r) => `${r.label} ${r.max}x`)
          .join(", ")}
        . At the top, the game cashes out for you.
      </p>
      <p>
        Chance of reaching 1.5x is {pct(winChance(1.5))}, 2x is{" "}
        {pct(winChance(2))} and 10x is {pct(winChance(10))}. The game returns{" "}
        {pct(RTP)} of all bets to players on average, so expect to lose coins
        over time. Every round is random.
      </p>
      <p>Leaving the page during a flight loses the bet.</p>
    </div>
  );
}
