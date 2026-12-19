"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { isAdminPage } from "@/lib/admin";
import { sound } from "@/lib/sound";
import { useGameStore } from "@/lib/store";

/** Keeps sound in step with sign-in, the mute setting and tab visibility.
 *  The admin panel is always silent. */
export default function SoundManager() {
  const pathname = usePathname();
  const on = useGameStore(
    (s) => s.profile !== null && !s.muted && !(s.isAdmin && isAdminPage(pathname))
  );

  useEffect(() => {
    const sync = () => sound.setEnabled(on && !document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [on]);

  useEffect(() => {
    const events = ["click", "keydown"] as const;
    events.forEach((e) => addEventListener(e, sound.unlock));
    return () => events.forEach((e) => removeEventListener(e, sound.unlock));
  }, []);

  return null;
}
