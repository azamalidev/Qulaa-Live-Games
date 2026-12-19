import { notFound } from "next/navigation";
import ComingSoon from "@/components/ComingSoon";
import { GAMES, getGame } from "@/lib/games/registry";

/**
 * Every game marked "soon" in the registry gets this page. Live games have
 * their own folder (for example app/games/rocket), which Next.js prefers
 * over this dynamic route.
 */
export function generateStaticParams() {
  return GAMES.filter((g) => g.status === "soon").map((g) => ({ id: g.id }));
}

export default function Page({ params }: { params: { id: string } }) {
  const game = getGame(params.id);
  if (!game || game.id !== params.id || game.status !== "soon") notFound();
  return <ComingSoon id={game.id} />;
}
