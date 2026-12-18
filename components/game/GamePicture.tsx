import type { GameMeta } from "@/lib/games/registry";
import { GameArt } from "../Icons";

/** The game's picture if it has one, otherwise its drawn artwork. */
export default function GamePicture({
  game,
  className,
}: {
  game: GameMeta;
  className?: string;
}) {
  if (game.image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={game.image} alt="" className={`object-contain ${className ?? ""}`} />;
  }
  return <GameArt id={game.id} className={className} />;
}
