import Link from "next/link";
import { COMING_SOON, type SoonId } from "@/lib/games";
import AppShell from "./AppShell";
import { GameArt } from "./Icons";

export default function ComingSoon({ id }: { id: SoonId }) {
  const { name, text } = COMING_SOON[id];
  return (
    <AppShell title={name}>
      <main className="mx-auto flex max-w-sm flex-col items-center px-4 py-16 text-center">
        <GameArt id={id} className="h-28 w-28" />
        <h1 className="mt-6 text-2xl font-bold">{name}</h1>
        <p className="mt-2 text-muted">{text} This game is not open yet.</p>
        <Link href="/games/rocket" className="btn-primary mt-8">
          Play Rocket Crash
        </Link>
      </main>
    </AppShell>
  );
}
