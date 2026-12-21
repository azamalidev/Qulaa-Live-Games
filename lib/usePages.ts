"use client";

import { useEffect, useState } from "react";
import { PAGE_SIZE } from "@/components/admin/Pager";
import type { Page } from "./admin";

/**
 * One page of an admin list, loaded from the server. Goes back to the first
 * page when the period changes, and loads again when `refresh` changes.
 * `fallback` is paged here instead until 20261221_game_admin_pages.sql has run.
 * `load` must be a constant function.
 */
export function usePages<T>(
  load: (days: number, page: number, size: number) => Promise<Page<T> | null>,
  days: number,
  refresh: unknown,
  fallback: T[]
) {
  const [at, setAt] = useState({ days, page: 0 });
  // Another period: forget the page, also for when this period is chosen again.
  if (at.days !== days) setAt({ days, page: 0 });
  const page = at.days === days ? at.page : 0;
  const [data, setData] = useState<Page<T> | null>(null);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    setBusy(true);
    load(days, page, PAGE_SIZE)
      .then((next) => {
        if (!alive) return;
        setMissing(next === null);
        setData(next);
        setError("");
        // The list got shorter: step back to its last page.
        const last = Math.max(0, Math.ceil((next?.total ?? Infinity) / PAGE_SIZE) - 1);
        if (page > last) setAt({ days, page: last });
      })
      .catch((e) => alive && setError((e as Error).message))
      .finally(() => alive && setBusy(false));
    return () => {
      alive = false;
    };
  }, [load, days, page, refresh]);

  const local = missing || !data;
  return {
    rows: local ? fallback.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE) : data.rows,
    total: local ? fallback.length : data.total,
    page,
    setPage: (p: number) => setAt({ days, page: p }),
    busy,
    error,
  };
}
