"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AdminProfile from "@/components/admin/AdminProfile";
import AppShell from "@/components/AppShell";
import { Coin, Icon } from "@/components/Icons";
import RoundList from "@/components/RoundList";
import { fmt } from "@/lib/format";
import { gameApi, type History } from "@/lib/game";
import { useGameStore } from "@/lib/store";

export default function ProfilePage() {
  const router = useRouter();
  const profile = useGameStore((s) => s.profile);
  const isAdmin = useGameStore((s) => s.isAdmin);
  const signOut = useGameStore((s) => s.signOut);
  const [history, setHistory] = useState<History | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!profile || isAdmin) return;
    gameApi.history(30).then(setHistory, (e) => setError(e.message));
  }, [profile, isAdmin]);

  const name = profile?.displayName || profile?.email || "Player";
  const stats: [string, string][] = history
    ? [
        ["Rounds played", fmt(history.played)],
        ["Won", fmt(history.won)],
        ["Lost", fmt(history.lost)],
        [
          "Win rate",
          history.played
            ? `${Math.round((history.won / history.played) * 100)}%`
            : "0%",
        ],
      ]
    : [];

  return (
    <AppShell>
      {profile && isAdmin && <AdminProfile profile={profile} />}
      {profile && !isAdmin && (
        <main className="mx-auto grid max-w-6xl gap-4 px-4 py-5 sm:py-8 md:grid-cols-[340px_1fr] md:items-start">
          <div className="space-y-4">
            <section className="card p-5">
              <div className="flex items-center gap-4">
                {profile.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={profile.photoUrl}
                    alt=""
                    className="h-14 w-14 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#ff4fa3] to-[#6d3df0] text-xl font-semibold">
                    {name.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <h1 className="truncate font-semibold">{name}</h1>
                  {profile.displayId && (
                    <p className="text-sm text-muted">ID {profile.displayId}</p>
                  )}
                  {profile.displayName && profile.email && (
                    <p className="truncate text-sm text-muted">{profile.email}</p>
                  )}
                </div>
              </div>
              <div className="mt-5 border-t border-white/10 pt-4">
                <div className="text-sm text-muted">Coins</div>
                <div className="mt-1 flex items-center gap-2 text-3xl font-bold tabular-nums">
                  <Coin className="h-7 w-7" />
                  {fmt(profile.totalCoins)}
                </div>
                <p className="mt-1 text-xs text-muted">
                  The same balance as in the Qulaa Live app.
                </p>
              </div>
            </section>

            {history && (
              <dl className="card divide-y divide-white/10 px-5">
                {stats.map(([label, value]) => (
                  <div key={label} className="flex justify-between py-3 text-sm">
                    <dt className="text-muted">{label}</dt>
                    <dd className="font-semibold tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
            )}

            <button
              type="button"
              onClick={async () => {
                await signOut();
                router.replace("/login");
              }}
              className="btn-secondary w-full gap-2"
            >
              <Icon name="logout" />
              Sign out
            </button>
          </div>

          <section className="card p-5">
            <h2 className="font-semibold">Game history</h2>
            {error ? (
              <p className="py-8 text-center text-sm text-[#ff97a2]">{error}</p>
            ) : history ? (
              <RoundList rounds={history.rounds} showGame />
            ) : (
              <p className="py-8 text-center text-sm text-muted">Loading…</p>
            )}
          </section>
        </main>
      )}
    </AppShell>
  );
}
