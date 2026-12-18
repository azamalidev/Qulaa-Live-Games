import Link from "next/link";
import { liveGames, type GameMeta } from "@/lib/games/registry";
import AppShell from "./AppShell";
import GamePicture from "./game/GamePicture";

export default function ComingSoon({ game }: { game: GameMeta }) {
  const [featured] = liveGames();
  return (
    <AppShell title={game.name}>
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
    </AppShell>
  );
}
