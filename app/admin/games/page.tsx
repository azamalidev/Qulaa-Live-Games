"use client";

import { useEffect, useState } from "react";
import AdminFrame from "@/components/admin/AdminFrame";
import GameCards from "@/components/admin/GameCards";
import GamePanel from "@/components/admin/GamePanel";
import { adminApi } from "@/lib/admin";
import { useAdminData } from "@/lib/useAdminData";

const TABS = [
  { id: "games", label: "Games" },
  { id: "settings", label: "Game settings" },
] as const;
type Tab = (typeof TABS)[number]["id"];

/** Two tabs: which games players see, and each game's numbers and settings. */
export default function AdminGamesPage() {
  const [tab, setTab] = useState<Tab>("games");
  const [days, setDays] = useState(7);
  const { data, error, switching, updatedAt, refresh } = useAdminData(adminApi.overview, days);
  const settings = tab === "settings";

  // The dashboard links to a game's settings as /admin/games#rocket.
  useEffect(() => {
    if (window.location.hash) setTab("settings");
  }, []);

  return (
    <AdminFrame
      title="Games"
      subtitle={
        settings
          ? "Settings apply to every player at once. Each change is saved in the admin audit log."
          : "Choose which games players see on the site."
      }
      days={settings ? days : undefined}
      onDays={setDays}
      switching={switching}
      updatedAt={updatedAt}
    >
      <div role="tablist" aria-label="Games" className="flex gap-6 border-b border-white/15">
        {TABS.map((t) => (
          <button
            key={t.id}
            id={`tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            onClick={() => setTab(t.id)}
            className={`-mb-px h-11 border-b-2 text-sm font-semibold transition-colors sm:text-base ${
              tab === t.id
                ? "border-gold text-white"
                : "border-transparent text-muted hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="card p-4 text-sm text-[#ff97a2]">
          {error}
        </p>
      )}
      {!data && !error && <p className="card p-8 text-center text-muted">Loading…</p>}
      {data && (
        <>
          <div role="tabpanel" id="panel-games" aria-labelledby="tab-games" hidden={settings}>
            <GameCards games={data.games} onSettings={() => setTab("settings")} />
          </div>
          {/* Kept on the page while hidden, so unsaved changes survive a tab switch. */}
          <div
            role="tabpanel"
            id="panel-settings"
            aria-labelledby="tab-settings"
            hidden={!settings}
            className="space-y-5"
          >
            {data.games.map((g) => (
              <GamePanel
                key={g.id}
                game={g}
                days={days}
                from={data.from}
                switching={switching}
                onSaved={refresh}
              />
            ))}
          </div>
        </>
      )}
    </AdminFrame>
  );
}
