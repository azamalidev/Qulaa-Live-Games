"use client";

import Link from "next/link";
import { getGame, liveGames } from "@/lib/games/registry";
import { useGameStore } from "@/lib/store";
import AppShell from "./AppShell";
import GameGate from "./game/GameGate";
import GamePicture from "./game/GamePicture";

export default function ComingSoon({ id }: { id: string }) {
  const game = getGame(id)!;
  const hidden = useGameStore((s) => s.hiddenGames);
  const featured = liveGames().find((g) => !hidden.includes(g.id));
  return (
    <AppShell title={game.name}>
      <GameGate id={id}>
      <main className="mx-auto flex max-w-sm flex-col items-center px-4 py-16 text-center">
        <GamePicture game={game} className="h-28 w-28" />
        <h1 className="mt-6 text-2xl font-bold">{game.name}</h1>
        <p className="mt-2 text-muted">{game.tagline} This game is not open yet.</p>
        {featured ? (
          <Link href={`/games/${featured.id}`} className="btn-primary mt-8">
            Play {featured.name}
          </Link>
        ) : (
          <Link href="/games" className="btn-primary mt-8">
            All games
          </Link>
        )}
      </main>
      </GameGate>
    </AppShell>
  );
}
