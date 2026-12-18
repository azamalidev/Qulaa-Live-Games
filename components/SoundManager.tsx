"use client";

import { useEffect } from "react";
import { sound } from "@/lib/sound";
import { useGameStore } from "@/lib/store";

/** Keeps sound in step with sign-in, the mute setting and tab visibility. */
export default function SoundManager() {
  const on = useGameStore((s) => s.profile !== null && !s.muted);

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
