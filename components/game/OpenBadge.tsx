"use client";

import { useEffect, useState } from "react";
import { gameApi } from "@/lib/game";

/**
 * Shows "Closed" when an admin has closed a live game. Shows nothing while
 * loading, when the game is open, or when the server does not know it.
 */
export default function OpenBadge({ id, className = "" }: { id: string; className?: string }) {
  const [open, setOpen] = useState<boolean | null>(null);

  useEffect(() => {
    let alive = true;
    gameApi.isOpen(id).then((v) => alive && setOpen(v));
    return () => {
      alive = false;
    };
  }, [id]);

  if (open !== false) return null;
  return (
    <span
      className={`rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-[#ff97a2] backdrop-blur ${className}`}
    >
      Closed
    </span>
  );
}
