"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useGameStore } from "./store";

const REFRESH_MS = 20_000;

/**
 * Admin data for a period. Loads again when the period changes, every 20
 * seconds and when the tab comes back into view. `load` must be a constant
 * function. An answer for a period that is no longer chosen is dropped.
 */
export function useAdminData<T>(load: (days: number) => Promise<T>, days: number) {
  const isAdmin = useGameStore((s) => s.isAdmin);
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  /** True while the numbers on screen are for another period. */
  const [switching, setSwitching] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const latest = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++latest.current;
    try {
      const next = await load(days);
      if (request !== latest.current) return;
      setData(next);
      setError("");
      setUpdatedAt(new Date());
    } catch (e) {
      if (request !== latest.current) return;
      setError((e as Error).message);
    }
    setSwitching(false);
  }, [load, days]);

  useEffect(() => {
    if (!isAdmin) return;
    setSwitching(true);
    refresh();
    const ifVisible = () => {
      if (!document.hidden) refresh();
    };
    const timer = setInterval(ifVisible, REFRESH_MS);
    document.addEventListener("visibilitychange", ifVisible);
    return () => {
      latest.current++;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", ifVisible);
    };
  }, [isAdmin, refresh]);

  return { data, error, switching, updatedAt, refresh };
}
