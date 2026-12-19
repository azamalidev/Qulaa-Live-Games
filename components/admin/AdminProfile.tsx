"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import { Coin, Icon } from "@/components/Icons";
import { adminApi } from "@/lib/admin";
import { fmt } from "@/lib/format";
import { useGameStore, type Profile } from "@/lib/store";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { AdminGame } from "./GamePanel";

const when = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
    : "—";

/** An admin's profile: who they are and the games they manage, not their play. */
export default function AdminProfile({ profile }: { profile: Profile }) {
  const router = useRouter();
  const signOut = useGameStore((s) => s.signOut);
  const [dates, setDates] = useState<{ lastSignIn?: string; created?: string }>({});
  const [games, setGames] = useState<AdminGame[] | null>(null);
  const [error, setError] = useState("");
  const name = profile.displayName || profile.email || "Admin";

  useEffect(() => {
    supabaseBrowser()
      .auth.getUser()
      .then(({ data: { user } }) =>
        setDates({ lastSignIn: user?.last_sign_in_at, created: user?.created_at })
      );
    adminApi.overview(1).then(
      (o) => setGames(o.games),
      (e) => setError(e.message)
    );
  }, []);

  const details: [string, React.ReactNode][] = [
    ["Name", profile.displayName || "—"],
    ["Email", profile.email || "—"],
    ["Qulaa Live ID", profile.displayId || "—"],
    [
      "Coins",
      <span key="coins" className="inline-flex items-center gap-1.5">
        <Coin />
        {fmt(profile.totalCoins)}
      </span>,
    ],
    ["Last sign-in", when(dates.lastSignIn)],
    ["Account created", when(dates.created)],
  ];

  return (
    <main className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:py-8">
      <section className="card flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-7">
        <Avatar src={profile.photoUrl} name={name} className="h-20 w-20 !text-3xl" />
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xl font-bold">
            <span className="min-w-0 truncate">{name}</span>
            <span className="rounded-full bg-gold px-3 py-0.5 text-xs font-semibold text-bg">Admin</span>
          </h1>
          <p className="mt-1 text-sm text-muted">
            You can see all game results and change the settings of every game.
          </p>
        </div>
        <button
          type="button"
          onClick={async () => {
            await signOut();
            router.replace("/login");
          }}
          className="btn-secondary shrink-0 gap-2 lg:hidden"
        >
          <Icon name="logout" />
          Sign out
        </button>
      </section>

      <div className="grid gap-5 xl:grid-cols-2 xl:items-start">
        <section className="card p-5 sm:px-7">
          <h2 className="font-semibold">Account details</h2>
          <dl className="mt-2 divide-y divide-white/10 text-sm">
            {details.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 py-3">
                <dt className="shrink-0 text-muted">{label}</dt>
                <dd className="min-w-0 break-words text-right font-medium tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="card p-5 sm:px-7">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold">Games you manage</h2>
            <Link href="/admin/games" className="text-sm font-semibold text-gold hover:underline">
              Change settings
            </Link>
          </div>
          {error && <p className="py-4 text-sm text-[#ff97a2]">{error}</p>}
          {!games && !error && <p className="py-4 text-sm text-muted">Loading…</p>}
          <ul className="mt-2 divide-y divide-white/10 text-sm">
            {games?.map((g) => (
              <li key={g.id} className="flex items-start justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="font-medium">{g.name}</p>
                  <p className="mt-0.5 text-muted">
                    House edge {Math.round(Number(g.house_edge) * 1000) / 10}% · Bets{" "}
                    {fmt(Number(g.min_bet))} to {fmt(Number(g.max_bet))}
                  </p>
                  <p className="text-xs text-muted">Last changed {when(g.updated_at)}</p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    g.is_enabled ? "bg-win/15 text-win" : "bg-loss/15 text-loss"
                  }`}
                >
                  {g.is_enabled ? "Open" : "Closed"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
