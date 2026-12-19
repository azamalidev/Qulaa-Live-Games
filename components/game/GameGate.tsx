"use client";

import Link from "next/link";
import { ALL_GAMES } from "@/lib/games/registry";
import { useGameStore } from "@/lib/store";
import MaintenanceNotice from "./MaintenanceNotice";

/**
 * Closes a game's page when an admin hides it or turns all games off, also
 * for players already on it. Only a running round keeps it open, so nobody
 * loses the cash-out button in the middle of a flight.
 */
export default function GameGate({ id, children }: { id: string; children: React.ReactNode }) {
  const paused = useGameStore((s) => s.hiddenGames.includes(ALL_GAMES));
  const hidden = useGameStore((s) => s.hiddenGames.includes(id)) || paused;
  const inRound = useGameStore((s) => s.inRound);

  if (!hidden || inRound) return <>{children}</>;
  if (paused) {
    return (
      <main className="px-4 py-16">
        <MaintenanceNotice />
      </main>
    );
  }
  return (
    <main className="mx-auto max-w-sm px-4 py-16 text-center">
      <h1 className="text-2xl font-bold">This game is not available</h1>
      <p className="mt-2 text-muted">It may come back later.</p>
      <Link href="/games" className="btn-primary mt-8">
        See all games
      </Link>
    </main>
  );
}
