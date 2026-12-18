"use client";

import { useCallback, useEffect, useState } from "react";
import AdminFrame from "@/components/admin/AdminFrame";
import GamePanel from "@/components/admin/GamePanel";
import { adminApi, type Overview } from "@/lib/admin";
import { useGameStore } from "@/lib/store";

/** Every game's numbers and settings: open/closed, odds, bets, its own options. */
export default function AdminGamesPage() {
  const isAdmin = useGameStore((s) => s.isAdmin);
  const [days, setDays] = useState(7);
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setData(await adminApi.overview(days));
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, [days]);

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin, load]);

  return (
    <AdminFrame
      title="Games"
      subtitle="Settings apply to every player at once. Each change is saved in the admin audit log."
      days={days}
      onDays={setDays}
    >
      {error && (
        <p role="alert" className="card p-4 text-sm text-[#ff97a2]">
          {error}
        </p>
      )}
      {!data && !error && <p className="card p-8 text-center text-muted">Loading…</p>}
      {data?.games.map((g) => (
        <GamePanel key={g.id} game={g} days={days} onSaved={load} />
      ))}
    </AdminFrame>
  );
}
