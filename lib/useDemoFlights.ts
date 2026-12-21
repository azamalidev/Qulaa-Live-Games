"use client";

import { useEffect, useRef, useState, type MutableRefObject } from "react";
import type { Flight } from "@/components/RocketStage";
import { multiplierAt } from "./games/rocket";
import { sound } from "./sound";

/** Countdown before every flight. */
export const COUNTDOWN_MS = 10_000;
/** How long a result stays on screen before the countdown starts. */
const RESULT_MS = 3000;

export interface DemoFlight {
  phase: "countdown" | "launching" | "flying" | "crashed";
  mult: number;
  /** Milliseconds until the next demo flight, during the countdown. */
  left: number;
}

export interface DemoOptions {
  pace: number;
  max: number;
  houseEdge: number;
  ignitionMs: number;
}

/** Same odds as public._game_crash_point, so a demo never looks luckier than a real round. */
const crashPoint = ({ houseEdge, max }: DemoOptions) =>
  Math.min(max, Math.max(1, Math.floor(((1 - houseEdge) / (1 - Math.random())) * 100) / 100));

/**
 * Keeps the rocket flying while the player has no round of their own.
 * Only a drawing: no bet, no server call, nothing saved. The game's rules
 * tell players that nobody has a bet in these flights.
 */
export function useDemoFlights(
  active: boolean,
  flight: MutableRefObject<Flight>,
  options: DemoOptions | null
): DemoFlight | null {
  const [demo, setDemo] = useState<DemoFlight | null>(null);
  // Read at each lift-off, so changing the risk never restarts a flight.
  const latest = useRef(options);
  latest.current = options;

  useEffect(() => {
    if (!active || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    let phase: DemoFlight["phase"] | "result" = "countdown";
    let since = performance.now();
    let liftOffAt = since + COUNTDOWN_MS;
    let crash = 1;
    let run = latest.current;

    const show = (next: Flight["phase"], mult: number, at: number) => {
      flight.current = { phase: next, mult, since: at };
    };
    // Leave the player's own result on screen for a moment first.
    if (flight.current.phase === "won" || flight.current.phase === "crashed") phase = "result";

    const loop = (frame: number) => {
      const now = Math.max(frame, since);
      raf = requestAnimationFrame(loop);

      if ((phase === "result" || phase === "crashed") && now - since >= RESULT_MS) {
        phase = "countdown";
        liftOffAt = now + COUNTDOWN_MS;
        show("idle", 1, now);
      }
      if (phase === "countdown") {
        const left = Math.min(COUNTDOWN_MS, liftOffAt - now);
        if (left > 0) {
          setDemo({ phase, mult: 1, left });
          return;
        }
        run = latest.current;
        if (!run) return;
        crash = crashPoint(run);
        phase = "launching";
        since = now;
        show("launching", 1, now);
        setDemo({ phase, mult: 1, left: 0 });
      } else if (phase === "launching" && run && now - since >= run.ignitionMs) {
        phase = "flying";
        since = now;
        show("flying", 1, now);
      } else if (phase === "flying" && run) {
        const mult = Math.min(crash, multiplierAt((now - since) / 1000, run.pace));
        if (mult >= crash) {
          phase = "crashed";
          since = now;
          sound.stopEngine();
          show("crashed", crash, now);
        } else {
          flight.current.mult = mult;
        }
        setDemo({ phase, mult, left: 0 });
      }
      if (phase === "launching" || phase === "flying") sound.engine(flight.current.mult, false);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      sound.stopEngine();
      setDemo(null);
      // Back on the pad, unless the player's own result is still showing.
      if (phase !== "result") show("idle", 1, performance.now());
    };
  }, [active, flight]);

  return demo;
}
