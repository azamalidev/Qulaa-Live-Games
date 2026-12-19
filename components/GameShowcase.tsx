"use client";

import { useEffect, useState, type ReactNode } from "react";
import { fmt } from "@/lib/format";
import { GAMES } from "@/lib/games/registry";
import { GameArt } from "./Icons";

/**
 * The login page's side panel: a looping demo that plays a short round of each
 * game and drops the coins into a balance. It is only a drawing. Nothing here
 * talks to the server, and every number is made up for the demo.
 *
 * Each scene is drawn from `t`, the seconds since it began.
 */
const SCENE_S = 6.5;
const WIN_AT = 3.6;
const COINS = 9;
const PILL = { x: 500, y: 34 };

const r2 = (n: number) => Math.round(n * 100) / 100;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
/** How far t is through a span, from 0 to 1. */
const span = (t: number, from: number, length: number) => clamp((t - from) / length);
const easeOut = (p: number) => 1 - (1 - p) ** 3;
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

interface Scene {
  background: string;
  start: number; // balance before the win
  prize: number;
  /** Where the result is written; the coins fly from here. */
  at: { x: number; y: number };
  result: (t: number) => string;
  draw: (t: number) => ReactNode;
}

function Rocket({ t }: { t: number }) {
  // A quadratic curve, cut at the rocket's position.
  const [a, c, b] = [[30, 385], [330, 375], [455, 190]];
  const u = 0.12 + 0.88 * span(t, 0, WIN_AT) ** 1.3;
  const c1 = [lerp(a[0], c[0], u), lerp(a[1], c[1], u)];
  const c2 = [lerp(c[0], b[0], u), lerp(c[1], b[1], u)];
  const x = lerp(c1[0], c2[0], u);
  const y = lerp(c1[1], c2[1], u) + Math.sin(t * 5) * 2;
  const angle = (Math.atan2(c2[1] - c1[1], c2[0] - c1[0]) * 180) / Math.PI + 90;
  const flame = 1 + Math.sin(t * 40) * 0.12;
  return (
    <>
      {[[90, 250], [215, 300], [330, 95], [400, 60], [590, 160], [560, 330], [260, 215], [610, 260]].map(
        ([sx, sy], i) => (
          <circle key={i} cx={r2(((sx - t * 14 + 680) % 680) - 20)} cy={sy} r={i % 3 ? 1.5 : 2.5} fill="#cfc2f2" />
        )
      )}
      <path
        d={`M${a}Q${c1.map(r2)} ${r2(x)} ${r2(y)}`}
        fill="none"
        stroke="#ffc83d"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <g transform={`translate(${r2(x)} ${r2(y)}) rotate(${r2(angle)})`}>
        <g transform={`scale(1 ${r2(flame)})`}>
          <path d="M-13-12h26c0 24-6 38-13 52-7-14-13-28-13-52z" fill="#ff8a3d" />
          <path d="M-7-12H7c0 14-3 23-7 32-4-9-7-18-7-32z" fill="#ffe08a" />
        </g>
        <image href="/rocket.svg" x="-55" y="-155" width="110" height="151" />
      </g>
    </>
  );
}

const POCKETS = [7, 4, 9, 2, 11, 6, 1, 8, 3, 10, 5, 12];

function Roulette({ t }: { t: number }) {
  const turn = 1440 * easeOut(span(t, 0, WIN_AT - 0.1)); // ends with 7 on top
  const won = t >= WIN_AT;
  return (
    <g transform="translate(195 238) scale(.94)">
      <circle r="160" fill="#8a5608" />
      <circle r="154" fill="#ffc83d" />
      <g transform={`rotate(${r2(turn)})`}>
        {POCKETS.map((n, i) => (
          <g key={n} transform={`rotate(${i * 30})`}>
            <path
              d="M0 0L-37.500-140A145 145 0 0 1 37.500-140z"
              fill={n % 2 ? "#e0283f" : "#1b1030"}
              stroke="#ffc83d"
              strokeWidth="2"
            />
            <text y="-112" textAnchor="middle" fontSize="22" fontWeight="600" fill="#fff">
              {n}
            </text>
          </g>
        ))}
        <circle r="78" fill="#5a1230" stroke="#ffc83d" strokeWidth="5" />
        {[0, 45, 90, 135].map((d) => (
          <path key={d} d="M0-58V58" stroke="#ffc83d" strokeWidth="7" strokeLinecap="round" transform={`rotate(${d})`} />
        ))}
        <circle r="20" fill="#ffe08a" />
      </g>
      {won && (
        <path
          d="M0 0L-37.500-140A145 145 0 0 1 37.500-140z"
          fill="none"
          stroke="#fff"
          strokeWidth={r2(5 + Math.sin(t * 9) * 2)}
          strokeLinejoin="round"
        />
      )}
      <path d="M-15-178h30L0-146z" fill="#fff" />
    </g>
  );
}

function Lion() {
  return (
    <>
      {Array.from({ length: 12 }, (_, i) => (
        <circle key={i} cy="-36" r="15" fill="#a34b00" transform={`rotate(${i * 30})`} />
      ))}
      <circle r="35" fill="#ffb43d" />
      <circle cx="-13" cy="-6" r="4.500" fill="#2b1440" />
      <circle cx="13" cy="-6" r="4.500" fill="#2b1440" />
      <ellipse cy="13" rx="16" ry="12" fill="#ffe6bf" />
      <path d="M-7 5H7L0 13z" fill="#2b1440" />
      <path d="M0 13v4M-8 18q4 5 8 0q4 5 8 0" fill="none" stroke="#2b1440" strokeWidth="2.500" strokeLinecap="round" />
    </>
  );
}

function Tiger() {
  return (
    <>
      <circle cx="-30" cy="-30" r="14" fill="#ff8a3d" />
      <circle cx="30" cy="-30" r="14" fill="#ff8a3d" />
      <circle r="43" fill="#ff8a3d" />
      <path
        d="M0-42v18M-14-40l3 14M14-40l-3 14M-42-4l15 3M42-4l-15 3M-40 14l13-3M40 14l-13-3"
        stroke="#2b1440"
        strokeWidth="5.500"
        strokeLinecap="round"
      />
      <circle cx="-14" cy="-7" r="4.500" fill="#2b1440" />
      <circle cx="14" cy="-7" r="4.500" fill="#2b1440" />
      <ellipse cy="15" rx="19" ry="14" fill="#fff" />
      <path d="M-7 6H7L0 14z" fill="#2b1440" />
      <path d="M0 14v4M-8 20q4 5 8 0q4 5 8 0" fill="none" stroke="#2b1440" strokeWidth="2.500" strokeLinecap="round" />
    </>
  );
}

function Cards({ t }: { t: number }) {
  const lift = easeOut(span(t, WIN_AT, 0.4));
  const cards = [
    { name: "Lion", value: "K", x: 105, flip: 0.9, face: <Lion />, wins: true },
    { name: "Tiger", value: "9", x: 285, flip: 2.2, face: <Tiger />, wins: false },
  ];
  return (
    <>
      {cards.map((c) => {
        const deal = easeOut(span(t, c.wins ? 0 : 0.2, 0.5));
        const p = span(t, c.flip, 0.5);
        const open = p > 0.5;
        const y = lerp(520, 225, deal) + (c.wins ? -14 * lift : 8 * lift);
        return (
          <g
            key={c.name}
            opacity={c.wins ? 1 : 1 - 0.45 * lift}
            transform={`translate(${c.x} ${r2(y)}) scale(${r2(Math.max(0.02, Math.abs(Math.cos(p * Math.PI))))} 1)`}
          >
            <rect x="-78" y="-112" width="156" height="232" rx="16" fill="#130a33" opacity=".45" />
            <rect
              x="-78"
              y="-118"
              width="156"
              height="232"
              rx="16"
              fill={open ? "#fff" : "#5b2bd0"}
              stroke={c.wins && lift ? "#ffc83d" : open ? "#fff" : "#a98bff"}
              strokeWidth="6"
            />
            {open ? (
              <>
                <text x="-60" y="-72" fontSize="40" fontWeight="700" fill="#2b1440">
                  {c.value}
                </text>
                <g transform="translate(0 8)">{c.face}</g>
                <text y="96" textAnchor="middle" fontSize="22" fontWeight="600" fill="#2b1440">
                  {c.name}
                </text>
              </>
            ) : (
              <path d="M0-60L40 0 0 60-40 0z" fill="none" stroke="#a98bff" strokeWidth="6" strokeLinejoin="round" />
            )}
          </g>
        );
      })}
    </>
  );
}

const FOODS = [
  // fish, apple, drumstick, carrot, cheese, grapes
  <g key="fish">
    <path d="M-20 0C-10-15 10-13 15 0 10 13-10 15-20 0z" fill="#4aa8ff" />
    <path d="M12 0L26-11v22z" fill="#2478d6" />
    <circle cx="-9" cy="-3" r="2.500" fill="#12243f" />
  </g>,
  <g key="apple">
    <path d="M0-9c7-6 19-3 18 9-1 11-9 19-18 15-9 4-17-4-18-15-1-12 11-15 18-9z" fill="#e0283f" />
    <path d="M0-9c0-6 2-9 6-12" stroke="#6b3b12" strokeWidth="3.500" fill="none" strokeLinecap="round" />
  </g>,
  <g key="meat" transform="rotate(40)">
    <path d="M-3 6h6v15h-6z" fill="#fff1e4" />
    <circle cx="-4" cy="22" r="4.500" fill="#fff1e4" />
    <circle cx="4" cy="22" r="4.500" fill="#fff1e4" />
    <ellipse cy="-6" rx="14" ry="17" fill="#b5581c" />
  </g>,
  <g key="carrot" transform="rotate(35)">
    <path d="M-9-10H9L0 24z" fill="#ff8a3d" />
    <path d="M0-10v-13M-3-10l-7-10M3-10l7-10" stroke="#3ba64a" strokeWidth="4" strokeLinecap="round" />
  </g>,
  <g key="cheese">
    <path d="M-22 4L16-14 22 4z" fill="#ffe08a" />
    <path d="M-22 4h44v13h-44z" fill="#ffc83d" />
    <circle cx="-6" cy="11" r="3.500" fill="#d9951a" />
    <circle cx="10" cy="9" r="2.500" fill="#d9951a" />
  </g>,
  <g key="grapes" fill="#9a5cf0">
    <path d="M0-12v-11" stroke="#3ba64a" strokeWidth="4" strokeLinecap="round" />
    {[[-11, -8], [0, -8], [11, -8], [-6, 2], [6, 2], [0, 12]].map(([x, y]) => (
      <circle key={`${x}${y}`} cx={x} cy={y} r="7" />
    ))}
  </g>,
];

function Cat({ t }: { t: number }) {
  const picked = Math.floor(18 * easeOut(span(t, 0, WIN_AT - 0.3)) + 1e-6) % FOODS.length;
  const eat = span(t, WIN_AT, 0.5); // the fish jumps into the cat's mouth
  const size = 136 + (t > WIN_AT + 0.4 ? Math.sin(t * 14) * 4 : 0);
  return (
    <g transform="translate(195 232) scale(.9)">
      <GameArt id="greedy-cat" x={r2(-size / 2)} y={r2(-size / 2)} width={r2(size)} height={r2(size)} />
      {FOODS.map((food, i) => {
        const a = ((i * 60 - 90) * Math.PI) / 180;
        const x = r2(Math.cos(a) * 138);
        const y = r2(Math.sin(a) * 138);
        const on = i === picked;
        const p = i === 0 ? eat : 0;
        return (
          <g key={i}>
            <circle
              cx={x}
              cy={y}
              r={on ? 41 : 37}
              fill={on ? "#fff" : "#d5ecf5"}
              stroke={on ? "#ffc83d" : "#1c6c8c"}
              strokeWidth={on ? 7 : 3}
            />
            {p < 1 && (
              <g transform={`translate(${r2(lerp(x, 0, p))} ${r2(lerp(y, 26, p))}) scale(${r2(1 - p * 0.5)})`}>
                {food}
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}

const SCENES: Record<string, Scene> = {
  rocket: {
    background: "#25155a",
    start: 950,
    prize: 120,
    at: { x: 40, y: 150 },
    result: (t) => `${Math.exp(Math.log(2.4) * span(t, 0, WIN_AT) ** 1.5).toFixed(2)}x`,
    draw: (t) => <Rocket t={t} />,
  },
  roulette: {
    background: "#4b0d2b",
    start: 1070,
    prize: 100,
    at: { x: 400, y: 215 },
    result: (t) => (t < WIN_AT ? "" : "7 red"),
    draw: (t) => <Roulette t={t} />,
  },
  "lion-tiger": {
    background: "#2f1a7d",
    start: 1170,
    prize: 100,
    at: { x: 400, y: 215 },
    result: (t) => (t < WIN_AT ? "" : "Lion wins"),
    draw: (t) => <Cards t={t} />,
  },
  "greedy-cat": {
    background: "#0b3f58",
    start: 1270,
    prize: 250,
    at: { x: 400, y: 215 },
    result: (t) => (t < WIN_AT ? "" : "Fish!"),
    draw: (t) => <Cat t={t} />,
  },
};

const SHOWN = GAMES.filter((g) => g.id in SCENES);

/** Coins that leave the result one after another and land in the balance. */
function CoinStream({ t, from }: { t: number; from: Scene["at"] }) {
  return (
    <>
      {Array.from({ length: COINS }, (_, i) => {
        const p = span(t, WIN_AT + 0.4 + i * 0.09, 0.8);
        if (p <= 0 || p >= 1) return null;
        const e = p * p * (3 - 2 * p);
        const x = lerp(from.x + 20 + (i % 3) * 26, PILL.x, e);
        const y = lerp(from.y + 30, PILL.y, e) - Math.sin(p * Math.PI) * (20 + (i % 4) * 16);
        return <image key={i} href="/coin.png" x={r2(x - 15)} y={r2(y - 15)} width="30" height="30" />;
      })}
    </>
  );
}

export default function GameShowcase() {
  const [{ index, t }, setClock] = useState({ index: 0, t: 0 });

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setClock({ index: 0, t: SCENE_S - 0.5 }); // a still of the finished round
      return;
    }
    let last = performance.now();
    let raf = requestAnimationFrame(function tick(now) {
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      setClock((c) =>
        c.t + dt < SCENE_S
          ? { ...c, t: c.t + dt }
          : { index: (c.index + 1) % SHOWN.length, t: 0 }
      );
      raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  const scene = SCENES[SHOWN[index].id];
  const won = t >= WIN_AT;
  const balance = scene.start + Math.round(scene.prize * span(t, WIN_AT + 1.1, 0.8));
  const fade = Math.min(span(t, 0, 0.3), 1 - span(t, SCENE_S - 0.3, 0.3));

  return (
    <section
      aria-label="Games on Qulaa Live"
      className="relative flex shrink-0 flex-col overflow-hidden rounded-2xl p-3 shadow-[0_20px_50px_-20px_rgba(5,0,20,0.9)] transition-colors duration-700 lg:rounded-3xl lg:px-10 lg:py-9 xl:px-12"
      style={{ backgroundColor: scene.background }}
    >
      <div className="hidden lg:block">
        <p className="max-w-xl text-4xl font-semibold leading-tight xl:text-5xl xl:leading-tight">
          Play games with your Qulaa coins
        </p>
        <p className="mt-3 text-white/75 xl:text-lg">
          The same coins you use in the Qulaa Live app.
        </p>
      </div>

      <svg
        viewBox="0 0 640 400"
        className="mx-auto h-auto w-full overflow-visible max-w-3xl lg:mt-6 lg:min-h-0 lg:flex-1 lg:basis-0"
        aria-hidden
      >
        <g opacity={r2(fade)}>
          {scene.draw(t)}
          <text x={scene.at.x} y={scene.at.y} fontSize="50" fontWeight="700" fill={won ? "#5ee884" : "#fff"}>
            {scene.result(t)}
          </text>
          {won && (
            <g opacity={r2(span(t, WIN_AT, 0.25))}>
              <image href="/coin.png" x={scene.at.x} y={scene.at.y + 17} width="30" height="30" />
              <text x={scene.at.x + 38} y={scene.at.y + 42} fontSize="28" fontWeight="600" fill="#fff">
                +{scene.prize}
              </text>
            </g>
          )}
        </g>
        <rect x={PILL.x - 24} y={PILL.y - 22} width="150" height="44" rx="22" fill="#000" opacity=".4" />
        <image href="/coin.png" x={PILL.x - 15} y={PILL.y - 15} width="30" height="30" />
        <text x={PILL.x + 25} y={PILL.y + 8} fontSize="23" fontWeight="600" fill="#fff">
          {fmt(balance)}
        </text>
        <CoinStream t={t} from={scene.at} />
      </svg>
    </section>
  );
}
