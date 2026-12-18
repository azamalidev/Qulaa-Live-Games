"use client";

import { useEffect, useRef, type MutableRefObject } from "react";

export type Phase = "idle" | "launching" | "flying" | "crashed" | "won";
export interface Flight {
  phase: Phase;
  mult: number;
  /** performance.now() when the current phase began */
  since: number;
}

/** Fixed, evenly scattered stars: position, depth (speed and size), twinkle. */
const STARS = Array.from({ length: 70 }, (_, i) => ({
  x: (i * 0.618034) % 1,
  y: (i * 0.754878) % 1,
  depth: 0.3 + ((i * 0.569) % 1) * 0.7,
  phase: i * 1.7,
}));
/** The Qulaa coin, loaded once on first use; null until it has loaded. */
let coin: HTMLImageElement | null = null;
function coinImage() {
  if (!coin) {
    coin = new Image();
    coin.src = "/coin.png";
  }
  return coin.complete && coin.naturalWidth ? coin : null;
}

const FLOOR = 26;
const GREEN = "#36c814";
/** Seconds after a crash before the next rocket rolls onto the pad. */
const NEXT_ROCKET_AT = 2;

/** Smallest 1/2/5 x 10^n step that splits the range into at most 6 ticks. */
function tickStep(range: number) {
  const raw = range / 6;
  const base = 10 ** Math.floor(Math.log10(raw));
  return base * ([1, 2, 5, 10].find((n) => base * n >= raw) ?? 10);
}

function draw(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  now: number,
  { phase, mult, since }: Flight,
  rocket: HTMLImageElement
) {
  const rocketH = Math.min(150, Math.max(88, h * 0.27));
  const rocketW = rocketH * (80 / 110);
  // The frame timestamp can be a few ms older than `since` (set with
  // performance.now() mid-frame), so clamp: a negative age gives NaN radii.
  const age = Math.max(0, (now - since) / 1000);

  const sky = ctx.createRadialGradient(w * 0.7, h * 0.3, 0, w * 0.7, h * 0.3, w);
  sky.addColorStop(0, "#3a1c78");
  sky.addColorStop(0.5, "#1c0e42");
  sky.addColorStop(1, "#0f0824");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // A crash shakes the whole scene for a moment.
  ctx.save();
  if (phase === "crashed" && age < 0.5) {
    const force = (0.5 - age) * 22;
    ctx.translate(Math.sin(now / 17) * force, Math.cos(now / 13) * force);
  }
  const burning = phase === "launching" || phase === "flying";

  // Stars stream past in flight, faster as the multiplier grows.
  const travel = phase === "idle" ? 0 : Math.log(mult) * h * 2.5;
  ctx.fillStyle = "#fff";
  for (const star of STARS) {
    const sy = (star.y * h + travel * star.depth) % h;
    ctx.globalAlpha =
      star.depth * (0.45 + 0.35 * Math.sin(now / 700 + star.phase));
    const len = phase === "flying" ? 2 + 9 * star.depth : 2 * star.depth;
    ctx.fillRect(star.x * w, sy, 2 * star.depth, len);
  }
  ctx.globalAlpha = 1;

  // The scale stretches as the rocket climbs, keeping it on screen.
  const range = Math.max(0.4, (mult - 1) * 1.6);
  const yOf = (m: number) => h - FLOOR - ((m - 1) / range) * (h - FLOOR - 16);

  const step = tickStep(range);
  ctx.font = "600 13px system-ui, sans-serif";
  ctx.textBaseline = "middle";
  for (let i = Math.floor(1 / step) + 1; i * step <= 1 + range; i++) {
    const value = i * step;
    const y = yOf(value);
    const color = value <= mult ? GREEN : "#fff";
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.fillRect(0, y, w, 1);
    ctx.fillStyle = color;
    ctx.fillRect(0, y - 1, 12, 3);
    ctx.fillText(`${Number(value.toFixed(2))}X`, 18, y);
  }

  const climb = (mult - 1) / range; // 0 .. 0.625
  const x = w * (0.42 + 0.5 * climb);
  const hover = phase === "idle" ? Math.sin(now / 600) * 4 - 4 : 0;
  const y = yOf(mult) + hover;

  const nextRocket =
    phase === "crashed" ? Math.min(1, Math.max(0, age - NEXT_ROCKET_AT)) : 0;

  if (mult > 1) {
    ctx.globalAlpha = 1 - nextRocket * 0.75;
    const fill = ctx.createLinearGradient(0, y, 0, h);
    fill.addColorStop(0, GREEN);
    fill.addColorStop(1, "rgba(54,200,20,0.04)");
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.quadraticCurveTo(x * 0.65, h - (h - y) * 0.25, x, y);
    ctx.lineTo(x, h);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.quadraticCurveTo(x * 0.65, h - (h - y) * 0.25, x, y);
    ctx.strokeStyle = "#a6ff8f";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  const drawRocket = (rx: number, ry: number, alpha: number) => {
    if (!rocket.complete || !rocket.naturalWidth) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.shadowColor = "rgba(90,170,255,0.8)";
    ctx.shadowBlur = 14;
    ctx.drawImage(rocket, rx - rocketW / 2, ry - rocketH, rocketW, rocketH);
    ctx.restore();
  };

  if (phase === "crashed") {
    drawExplosion(ctx, x, y - rocketH / 2, rocketH, age);
    if (nextRocket > 0) {
      drawRocket(w * 0.42, h - FLOOR + (1 - nextRocket) * 20, nextRocket);
    }
    ctx.restore();
    return;
  }

  // Exhaust smoke rolls over the pad at ignition and thins out after lift-off.
  const smoke =
    phase === "launching"
      ? Math.min(1, age / 0.6)
      : phase === "flying"
        ? Math.max(0, 1 - age / 2)
        : 0;
  if (smoke > 0) {
    const padX = w * 0.42;
    for (let i = 0; i < 18; i++) {
      const life = (now / 1100 + i * 0.137) % 1;
      const side = i % 2 ? 1 : -1;
      ctx.globalAlpha = smoke * (1 - life) * 0.35;
      ctx.fillStyle = i % 3 ? "#d9d0f2" : "#ffc793";
      ctx.beginPath();
      ctx.arc(
        padX + side * life * rocketH * (0.5 + (i % 5) * 0.18),
        h - 10 - life * (i % 4) * 9,
        8 + life * rocketH * 0.22,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  if (burning) {
    const power = phase === "launching" ? Math.min(1, age / 1.2) : 1;
    const len = (rocketH * 0.36 + Math.sin(now / 35) * 6) * (0.4 + 0.6 * power);
    for (const [half, scale, color] of [
      [rocketW * 0.15, 1, "#ff6a1f"],
      [rocketW * 0.08, 0.6, "#ffe27a"],
    ] as const) {
      const tip = y + len * scale;
      ctx.beginPath();
      ctx.moveTo(x - half, y - 4);
      ctx.quadraticCurveTo(x - half, (y + tip) / 2, x, tip);
      ctx.quadraticCurveTo(x + half, (y + tip) / 2, x + half, y - 4);
      ctx.fillStyle = color;
      ctx.fill();
    }
  }

  const shake = burning
    ? Math.sin(now / 28) * (phase === "launching" ? 1.8 : 0.8)
    : 0;
  drawRocket(x + shake, y, 1);

  // A win throws coins out from the rocket.
  if (phase === "won" && age < 1.6) {
    ctx.globalAlpha = Math.min(1, (1.6 - age) * 2);
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      const speed = 90 + (i % 5) * 45;
      const cx = x + Math.cos(a) * speed * age;
      const cy =
        y - rocketH / 2 + Math.sin(a) * speed * age - 120 * age + 260 * age * age;
      const turn = Math.abs(Math.cos(age * 7 + i)); // spinning edge-on
      const img = coinImage();
      if (img) {
        const w = Math.max(2, 18 * turn);
        ctx.drawImage(img, cx - w / 2, cy - 9, w, 18);
      } else {
        ctx.beginPath();
        ctx.ellipse(cx, cy, 1 + 6 * turn, 7, 0, 0, Math.PI * 2);
        ctx.fillStyle = i % 3 ? "#ffc83d" : "#ffe99c";
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

/** Flash, shock ring, tumbling debris and smoke, over about two seconds. */
function drawExplosion(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  age: number
) {
  ctx.save();

  if (age < 2) {
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4;
      const spread = size * (0.2 + (i % 4) * 0.14) * Math.min(1, age * 2);
      ctx.globalAlpha = (1 - age / 2) * 0.3;
      ctx.fillStyle = i % 2 ? "#8d7cb8" : "#5d4c88";
      ctx.beginPath();
      ctx.arc(
        x + Math.cos(a) * spread,
        y + Math.sin(a) * spread - age * 26,
        size * (0.14 + age * 0.12),
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4;
      const speed = size * (0.9 + (i % 5) * 0.4);
      ctx.save();
      ctx.globalAlpha = Math.min(1, 2 - age);
      ctx.translate(
        x + Math.cos(a) * speed * age,
        y + Math.sin(a) * speed * age - 60 * age + 230 * age * age
      );
      ctx.rotate(age * (4 + (i % 4) * 2));
      const piece = 4 + (i % 4) * 2.5;
      ctx.fillStyle = ["#ee2436", "#ffc83d", "#9c0c25", "#ff8a3d"][i % 4];
      ctx.fillRect(-piece / 2, -piece / 2, piece, piece * 1.5);
      ctx.restore();
    }
  }

  if (age < 0.9) {
    const p = age / 0.9;
    const radius = size * (0.35 + 0.9 * Math.sqrt(p));
    ctx.globalAlpha = 1 - p;
    const blast = ctx.createRadialGradient(x, y, 0, x, y, radius);
    blast.addColorStop(0, "#fffbe8");
    blast.addColorStop(0.3, "#ffd34d");
    blast.addColorStop(0.65, "rgba(250,80,30,0.8)");
    blast.addColorStop(1, "rgba(240,50,40,0)");
    ctx.fillStyle = blast;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    ctx.strokeStyle = "#ffe9b0";
    ctx.lineWidth = 5 * (1 - p);
    ctx.beginPath();
    ctx.arc(x, y, size * 2.2 * Math.sqrt(p), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export default function RocketStage({
  flight,
}: {
  flight: MutableRefObject<Flight>;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const rocket = new Image();
    rocket.src = "/rocket.svg";
    let raf = 0;
    const loop = (now: number) => {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const pw = Math.round(w * dpr);
      const ph = Math.round(h * dpr);
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
      // Schedule first: one bad frame must never stop the animation.
      raf = requestAnimationFrame(loop);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      try {
        draw(ctx, w, h, now, flight.current, rocket);
      } catch (e) {
        ctx.restore(); // draw may have thrown between save and restore
        console.error("RocketStage frame skipped", e);
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [flight]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 h-full w-full"
      aria-hidden
    />
  );
}
