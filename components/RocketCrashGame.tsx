"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fmt } from "@/lib/format";
import { gameApi } from "@/lib/game";
import {
  MIN_CASHOUT,
  ROCKET_ID,
  multiplierAt,
  riskOrder,
  rocketApi,
  winChance,
  type RocketReply,
  type RocketRound,
  type RocketSettings,
} from "@/lib/games/rocket";
import { ALL_GAMES } from "@/lib/games/registry";
import { sound } from "@/lib/sound";
import { useGameStore } from "@/lib/store";
import { COUNTDOWN_MS, useDemoFlights } from "@/lib/useDemoFlights";
import ActivityTicker from "./game/ActivityTicker";
import BetControls from "./game/BetControls";
import DockButton from "./game/DockButton";
import OnlineBadge from "./game/OnlineBadge";
import { Coin } from "./Icons";
import RocketStage, { type Flight, type Phase } from "./RocketStage";
import RoundList from "./RoundList";
import Sheet from "./Sheet";

const REPLAY_DELAY_MS = 1200;
/** Time to read the result before a game that was turned off closes. */
const RESULT_MS = 4000;
/** How often to pick up an admin's changes while no rocket is flying. */
const SETTINGS_MS = 15_000;
/** How often to ask the server whether the rocket has crashed. */
const POLL_MS = 400;
const pct = (n: number) => `${Math.round(n * 1000) / 10}%`;
const floor2 = (n: number) => Math.floor(n * 100 + 1e-6) / 100;

/**
 * The server holds the crash point and settles every round. This component
 * only animates: it draws the multiplier from the server's lift-off time and
 * asks the server, a few times a second, whether the round has ended.
 */
export default function RocketCrashGame() {
  const balance = useGameStore((s) => s.profile?.totalCoins ?? 0);
  const setBalance = useGameStore((s) => s.setBalance);
  // An admin hid this game, or turned all games off, after it was opened.
  const unavailable = useGameStore(
    (s) => s.hiddenGames.includes(ROCKET_ID) || s.hiddenGames.includes(ALL_GAMES)
  );

  const [settings, setSettings] = useState<RocketSettings | null>(null);
  const [rounds, setRounds] = useState<RocketRound[]>([]);
  const [loadError, setLoadError] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [mult, setMult] = useState(1);
  const [bet, setBet] = useState(50);
  const [risk, setRisk] = useState("medium");
  const [autoOn, setAutoOn] = useState(false);
  const [autoAt, setAutoAt] = useState("2.00");
  const [payout, setPayout] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [coolingDown, setCoolingDown] = useState(false);
  const [sheet, setSheet] = useState<"auto" | "rounds" | "rules" | null>(null);

  const flight = useRef<Flight>({ phase: "idle", mult: 1, since: 0 });
  const round = useRef<RocketRound | null>(null);
  /** Server clock minus this browser's clock, in ms. */
  const offset = useRef(0);
  const raf = useRef(0);
  const poll = useRef<ReturnType<typeof setInterval>>();
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const launching = phase === "launching";
  const flying = launching || phase === "flying";

  // While a round runs, GameGate keeps this page open.
  const setInRound = useGameStore((s) => s.setInRound);
  const running = flying || busy;
  useEffect(() => {
    if (running) {
      setInRound(true);
      return;
    }
    const id = setTimeout(() => setInRound(false), RESULT_MS);
    return () => clearTimeout(id);
  }, [running, setInRound]);
  useEffect(() => () => setInRound(false), [setInRound]);
  const risks = settings?.config.risks ?? {};
  const level = risks[risk];

  const stopFlight = useCallback(() => {
    cancelAnimationFrame(raf.current);
    clearInterval(poll.current);
    sound.stopEngine();
  }, []);

  /** Show the server's verdict on a round that has ended. */
  const finish = useCallback(
    (reply: RocketReply) => {
      const r = reply.round;
      setBalance(reply.balance);
      if (r.status === "flying" || round.current?.id !== r.id) return;
      round.current = null;
      stopFlight();

      const won = r.status === "won";
      if (won) sound.win();
      else sound.crash();
      const endMult = (won ? r.cashout_mult : r.crash_point) ?? 1;
      const endPhase: Phase = won ? "won" : "crashed";
      flight.current = { phase: endPhase, mult: endMult, since: performance.now() };
      setPhase(endPhase);
      setMult(endMult);
      setPayout(r.payout);
      setRounds((list) => [r, ...list].slice(0, 30));
      setBusy(false);
      setCoolingDown(true);
      timer.current = setTimeout(() => setCoolingDown(false), REPLAY_DELAY_MS);
    },
    [setBalance, stopFlight]
  );

  const check = useCallback(async () => {
    const r = round.current;
    if (!r) return;
    try {
      finish(await rocketApi.check(r.id));
    } catch {
      // A missed poll is fine; the next one will catch up.
    }
  }, [finish]);

  /** Animate a round the server has started (or one resumed after a reload). */
  const fly = useCallback(
    (r: RocketRound) => {
      round.current = r;
      const liftOff = Date.parse(r.lift_off_at);
      const target = Math.min(r.auto_cashout ?? r.max_mult, r.max_mult);
      const startPhase: Phase = Date.now() + offset.current < liftOff ? "launching" : "flying";
      flight.current = { phase: startPhase, mult: 1, since: performance.now() };
      setPhase(startPhase);
      setMult(1);

      const loop = () => {
        if (round.current?.id !== r.id) return;
        const seconds = (Date.now() + offset.current - liftOff) / 1000;
        // Never draw past the auto cash-out; the server pays out there.
        const m = Math.min(multiplierAt(seconds, r.pace), target);
        if (seconds >= 0 && flight.current.phase === "launching") {
          flight.current = { phase: "flying", mult: m, since: performance.now() };
          setPhase("flying");
        }
        flight.current.mult = m;
        sound.engine(m);
        setMult(m);
        raf.current = requestAnimationFrame(loop);
      };
      raf.current = requestAnimationFrame(loop);
      poll.current = setInterval(check, POLL_MS);
    },
    [check]
  );

  /** Measure the clock difference from a reply's server time. */
  const sync = (sentAt: number, serverNow: string) => {
    offset.current = Date.parse(serverNow) - (sentAt + Date.now()) / 2;
  };

  useEffect(() => {
    let alive = true;
    const sentAt = Date.now();
    Promise.all([rocketApi.get(), gameApi.history(30)])
      .then(([state, history]) => {
        if (!alive) return;
        sync(sentAt, state.server_now);
        setSettings(state.game);
        setBalance(state.balance);
        setRounds(
          history.rounds
            .filter((r) => (r.game_id ?? ROCKET_ID) === ROCKET_ID)
            .slice(0, 14) as RocketRound[]
        );
        const levels = riskOrder(state.game.config.risks);
        setRisk((current) => (levels.includes(current) ? current : levels[0]));
        if (state.round) fly(state.round); // a flight from before a reload
      })
      .catch((e) => alive && setLoadError(e.message));
    return () => {
      // The round carries on at the server; it resumes on the next visit.
      alive = false;
      round.current = null;
      stopFlight();
      clearTimeout(timer.current);
    };
  }, [fly, setBalance, stopFlight]);

  /** Show settings an admin changed since the page opened. The server already
   *  applies them to every new round; this keeps the odds and limits on screen
   *  true. A bet is only moved when its limits changed, never while typing. */
  const refreshSettings = useCallback(async () => {
    if (document.hidden || round.current) return;
    try {
      const { game } = await rocketApi.get();
      setSettings(game);
    } catch {
      // Keep what we have; the next refresh will catch up.
    }
  }, []);

  useEffect(() => {
    const id = setInterval(refreshSettings, SETTINGS_MS);
    document.addEventListener("visibilitychange", refreshSettings);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", refreshSettings);
    };
  }, [refreshSettings]);

  const minBet = settings?.min_bet;
  const maxBet = settings?.max_bet;
  useEffect(() => {
    if (minBet === undefined || maxBet === undefined) return;
    setBet((b) => Math.min(Math.max(b, minBet), maxBet));
  }, [minBet, maxBet]);

  async function play() {
    if (!settings || round.current || coolingDown || busy) return;
    const auto = autoOn ? floor2(Number(autoAt)) : null;
    if (!Number.isFinite(bet) || bet < settings.min_bet || bet > settings.max_bet) {
      return setError(`Bet between ${fmt(settings.min_bet)} and ${fmt(settings.max_bet)} coins.`);
    }
    if (bet > balance) return setError("Not enough coins for this bet.");
    if (auto !== null && !(auto >= MIN_CASHOUT)) {
      return setError(`Auto cash out must be at least ${MIN_CASHOUT}x.`);
    }

    setError("");
    setBusy(true);
    setPhase("idle"); // clears the last result; the demo has covered it
    const sentAt = Date.now();
    try {
      const reply = await rocketApi.start(bet, risk, auto);
      sync(sentAt, reply.server_now);
      setBalance(reply.balance);
      setBusy(false);
      fly(reply.round);
    } catch (e) {
      setBusy(false);
      setError((e as Error).message);
      refreshSettings(); // perhaps the game just closed or its limits moved
    }
  }

  async function cashOut() {
    const r = round.current;
    if (!r || busy) return;
    setBusy(true);
    try {
      finish(await rocketApi.cashout(r.id));
    } catch (e) {
      setBusy(false);
      setError((e as Error).message);
    }
  }

  const canCashOut = phase === "flying" && floor2(mult) >= MIN_CASHOUT && !busy;
  const closed = (settings !== null && !settings.is_enabled) || unavailable;
  const edge = settings?.house_edge ?? 0;

  // Between the player's own rounds the rocket keeps flying as a demo.
  const demo = useDemoFlights(
    settings !== null && !closed && !running && !coolingDown,
    flight,
    settings && level
      ? { pace: level.pace, max: level.max, houseEdge: edge, ignitionMs: settings.config.ignition_ms }
      : null
  );
  const demoFlying = demo !== null && demo.phase !== "countdown";

  // The details panel describes the auto cash-out target, or 2x when it is off.
  const goal = autoOn
    ? Math.min(floor2(Number(autoAt)) || 2, level?.max ?? Infinity)
    : 2;

  if (loadError) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-[#ff97a2]">{loadError}</p>
        <button type="button" className="btn-secondary mt-6" onClick={() => location.reload()}>
          Try again
        </button>
      </main>
    );
  }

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
                  r.status === "lost"
                    ? "border-loss/40 bg-loss/15 text-[#ff97a2]"
                    : "border-win/40 bg-win/15 text-win"
                }`}
              >
                {r.crash_point?.toFixed(2)}x
              </span>
            ))}
          </div>

          <div
            className={`rim relative h-[calc(100svh-390px)] min-h-[250px] overflow-hidden rounded-[28px] md:h-auto md:min-h-0 md:flex-1 ${
              flying ? "rim-fast" : ""
            }`}
          >
            <RocketStage flight={flight} />
            <ActivityTicker game={ROCKET_ID} />
            <OnlineBadge game={ROCKET_ID} />
            <div
              className="pointer-events-none absolute inset-x-0 top-[26%] flex flex-col items-center px-4 text-center drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]"
              aria-live={flying || demo ? "off" : "polite"}
            >
              {demoFlying ? (
                <>
                  <p
                    className={`text-4xl font-bold tabular-nums md:text-6xl ${
                      demo.phase === "crashed" ? "text-loss" : "text-white"
                    }`}
                  >
                    {floor2(demo.mult).toFixed(2)}x
                  </p>
                  {demo.phase === "crashed" && (
                    <p className="text-sm font-medium text-muted md:text-lg">Crashed</p>
                  )}
                </>
              ) : demo || phase === "idle" ? (
                <>
                  <p className="text-lg font-semibold md:text-2xl">Ready for launch</p>
                  {demo && (
                    <>
                      <p className="text-sm font-medium tabular-nums text-muted md:text-lg">
                        Next flight in {Math.ceil(demo.left / 1000)}s
                      </p>
                      <div className="mt-2 h-1.5 w-44 overflow-hidden rounded-full bg-white/15 md:w-60">
                        <div
                          className="h-full origin-left rounded-full bg-loss"
                          style={{ transform: `scaleX(${demo.left / COUNTDOWN_MS})` }}
                        />
                      </div>
                    </>
                  )}
                </>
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
              {!demo && phase === "crashed" && (
                <p className="text-sm font-medium md:text-lg">Crashed</p>
              )}
              {!demo && phase === "won" && (
                <p className="flex items-center justify-center gap-1.5 text-sm font-medium md:text-lg">
                  Paid out <Coin className="h-4 w-4 md:h-5 md:w-5" /> {fmt(payout)}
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
            {riskOrder(risks).map((key) => (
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
                {risks[key].label}
              </button>
            ))}
          </div>

          <BetControls
            bet={bet}
            onChange={setBet}
            min={settings?.min_bet ?? 1}
            max={settings?.max_bet ?? 0}
            balance={balance}
            disabled={flying}
          />

          <dl className="hidden divide-y divide-white/10 text-sm md:block">
            {[
              ["Top multiplier", `${fmt(level?.max ?? 0)}x`, false],
              [`Chance of ${goal}x`, pct(winChance(goal, edge)), false],
              [`Payout at ${goal}x`, fmt(floor2((bet || 0) * goal)), true],
            ].map(([label, value, coin]) => (
              <div key={String(label)} className="flex justify-between py-2">
                <dt className="text-muted">{label}</dt>
                <dd className="flex items-center gap-1 font-semibold tabular-nums">
                  {coin && <Coin className="h-3.5 w-3.5" />}
                  {value}
                </dd>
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
                disabled={flying ? !canCashOut : coolingDown || busy || closed || !settings}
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
                      <span className="flex items-center justify-center gap-1 text-sm tabular-nums">
                        <Coin className="h-3.5 w-3.5" />
                        {fmt(floor2(bet * floor2(mult)))}
                      </span>
                    </>
                  ) : (
                    <span className={closed ? "text-base" : "text-xl"}>
                      {closed ? "CLOSED" : "PLAY"}
                    </span>
                  )}
                </span>
              </button>
            </div>
            <DockButton
              text="2×"
              label="Double"
              disabled={flying || bet < 1 || bet * 2 > balance || bet * 2 > (settings?.max_bet ?? 0)}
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
          {settings && <Rules settings={settings} />}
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
          {settings && <Rules settings={settings} />}
        </Sheet>
      )}
    </main>
  );
}

function Rules({ settings }: { settings: RocketSettings }) {
  const edge = settings.house_edge;
  return (
    <div className="space-y-3 text-sm leading-relaxed text-muted">
      <p>
        Set your bet and press Play. Cash out while the rocket is flying to win
        your bet times the multiplier. If it crashes first, you lose the bet.
        Bets and winnings use your Qulaa Live coins.
      </p>
      <p>
        Between your rounds the rocket flies by itself. Nobody has a bet in those
        flights; your own round starts when you press Play.
      </p>
      <p>
        Risk sets the speed and the top multiplier:{" "}
        {Object.values(settings.config.risks)
          .map((r) => `${r.label} ${fmt(r.max)}x`)
          .join(", ")}
        . At the top, the game cashes out for you.
      </p>
      <p>
        Chance of reaching 1.5x is {pct(winChance(1.5, edge))}, 2x is{" "}
        {pct(winChance(2, edge))} and 10x is {pct(winChance(10, edge))}. The
        game returns {pct(1 - edge)} of all bets to players on average, so
        expect to lose coins over time. Every round is random and decided on
        our server.
      </p>
      <p>
        Bets from {fmt(settings.min_bet)} to {fmt(settings.max_bet)} coins. If
        you leave during a flight, the round keeps going and any auto cash out
        still pays.
      </p>
    </div>
  );
}
