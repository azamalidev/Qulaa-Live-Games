import Link from "next/link";
import AppShell from "@/components/AppShell";
import { GameArt } from "@/components/Icons";
import { COMING_SOON, type SoonId } from "@/lib/games";

const TILE: Record<SoonId, string> = {
  roulette: "from-[#a3173f] to-[#3d0b2b]",
  "lion-tiger": "from-[#5b2bd0] to-[#1f0d56]",
  "greedy-cat": "from-[#0f6f86] to-[#0c2350]",
};

export default function GamesPage() {
  return (
    <AppShell>
      <main className="mx-auto max-w-6xl px-4 py-5 sm:py-8">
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
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/rocket.svg"
            alt=""
            className="hover-rocket absolute right-5 top-5 h-36 sm:right-[11%] sm:top-8 sm:h-56"
          />
          <div className="relative px-5 py-7 sm:px-10 sm:py-14">
            <h1 className="text-3xl font-bold sm:text-6xl">Rocket Crash</h1>
            <p className="mt-2 max-w-[190px] text-sm text-[#e9dffb] sm:mt-3 sm:max-w-sm sm:text-lg">
              Watch the multiplier climb. Cash out before the rocket crashes.
            </p>
            <Link href="/games/rocket" className="btn-primary mt-6 sm:px-10">
              Play now
            </Link>
          </div>
        </section>

        <h2 className="mb-3 mt-8 text-lg font-semibold">Coming soon</h2>
        <div className="grid grid-cols-3 gap-3 sm:gap-5">
          {(Object.keys(COMING_SOON) as SoonId[]).map((id) => (
            <Link key={id} href={`/games/${id}`} className="card group overflow-hidden">
              <div
                className={`grid h-24 place-items-center bg-gradient-to-br sm:h-40 ${TILE[id]}`}
              >
                <GameArt
                  id={id}
                  className="h-14 w-14 drop-shadow-xl transition-transform duration-300 group-hover:scale-110 sm:h-24 sm:w-24"
                />
              </div>
              <div className="p-3 sm:p-4">
                <div className="text-sm font-semibold sm:text-base">
                  {COMING_SOON[id].name}
                </div>
                <div className="hidden text-sm text-muted sm:block">
                  {COMING_SOON[id].text}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </main>
    </AppShell>
  );
}
