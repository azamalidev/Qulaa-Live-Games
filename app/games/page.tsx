"use client";

import Link from "next/link";
import AppShell from "@/components/AppShell";
import GamePicture from "@/components/game/GamePicture";
import MaintenanceNotice from "@/components/game/MaintenanceNotice";
import OpenBadge from "@/components/game/OpenBadge";
import { ALL_GAMES, GAMES, type GameMeta } from "@/lib/games/registry";
import { useGameStore } from "@/lib/store";

export default function GamesPage() {
  const hidden = useGameStore((s) => s.hiddenGames);
  const shown = GAMES.filter((g) => !hidden.includes(g.id));
  const featured = shown.find((g) => g.status === "live");
  // Live games first, then the ones coming soon, each in registry order.
  const all = [...shown].sort(
    (a, b) => Number(a.status !== "live") - Number(b.status !== "live")
  );

  if (hidden.includes(ALL_GAMES)) {
    return (
      <AppShell>
        <main className="px-4 py-10 sm:py-16">
          <MaintenanceNotice />
        </main>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <main className="mx-auto max-w-6xl px-4 py-5 sm:py-8">
        {featured && <Featured game={featured} />}

        <h2 className={`mb-3 text-lg font-semibold ${featured ? "mt-8" : ""}`}>All games</h2>
        {all.length === 0 && (
          <p className="card p-8 text-center text-muted">
            No games are available right now. Please check back later.
          </p>
        )}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
          {all.map((g) => (
            <Tile key={g.id} game={g} />
          ))}
        </div>
      </main>
    </AppShell>
  );
}

function Featured({ game }: { game: GameMeta }) {
  return (
    <section className="rim relative overflow-hidden rounded-3xl">
      <svg
        viewBox="0 0 400 200"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
        aria-hidden
      >
        <defs>
          <radialGradient id="glow" cx=".8" cy=".35" r=".75">
            <stop stopColor="#d3268b" stopOpacity=".75" />
            <stop offset=".5" stopColor="#5a22b8" stopOpacity=".55" />
            <stop offset="1" stopColor="#1b0c40" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="climb" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#36e05a" stopOpacity=".75" />
            <stop offset="1" stopColor="#36e05a" stopOpacity=".05" />
          </linearGradient>
        </defs>
        <rect width="400" height="200" fill="url(#glow)" />
        <path d="M0 200C150 195 260 150 325 80V200z" fill="url(#climb)" />
        <path
          d="M0 200C150 195 260 150 325 80"
          fill="none"
          stroke="#8dffa3"
          strokeWidth="3"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <GamePicture
        game={game}
        className="hover-rocket absolute right-5 top-5 h-36 w-36 sm:right-[11%] sm:top-8 sm:h-56 sm:w-56"
      />
      <div className="relative px-5 py-7 sm:px-10 sm:py-14">
        <span className="text-xs font-semibold uppercase tracking-widest text-gold">
          Featured
        </span>
        <h1 className="mt-1 flex items-center gap-3 text-3xl font-bold sm:text-6xl">
          {game.name}
          <OpenBadge id={game.id} className="text-sm" />
        </h1>
        <p className="mt-2 max-w-[190px] text-sm text-[#e9dffb] sm:mt-3 sm:max-w-sm sm:text-lg">
          {game.tagline}
        </p>
        <Link href={`/games/${game.id}`} className="btn-primary mt-6 sm:px-10">
          Play now
        </Link>
      </div>
    </section>
  );
}

function Tile({ game }: { game: GameMeta }) {
  const live = game.status === "live";
  return (
    <Link href={`/games/${game.id}`} className="card group overflow-hidden">
      <div
        className={`relative grid h-28 place-items-center bg-gradient-to-br sm:h-40 ${game.tile}`}
      >
        <GamePicture
          game={game}
          className="h-16 w-16 drop-shadow-xl transition-transform duration-300 group-hover:scale-110 sm:h-24 sm:w-24"
        />
        <span className="absolute left-2 top-2">
          {live ? (
            <OpenBadge id={game.id} />
          ) : (
            <span className="rounded-full bg-black/50 px-2.5 py-1 text-xs font-semibold text-muted backdrop-blur">
              Soon
            </span>
          )}
        </span>
      </div>
      <div className="p-3 sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold sm:text-base">{game.name}</span>
          {live && <span className="text-xs font-semibold text-gold">Play</span>}
        </div>
        <div className="hidden text-sm text-muted sm:block">{game.tagline}</div>
      </div>
    </Link>
  );
}
