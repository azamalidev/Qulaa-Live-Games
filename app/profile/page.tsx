"use client";

import AppShell from "@/components/AppShell";
import { Coin, Icon } from "@/components/Icons";
import RoundList from "@/components/RoundList";
import { fmt } from "@/lib/format";
import { useGameStore } from "@/lib/store";

export default function ProfilePage() {
  const { email, playerId, balance, played, wins, losses, rounds, logout } =
    useGameStore();

  const stats = [
    ["Rounds played", fmt(played)],
    ["Won", fmt(wins)],
    ["Lost", fmt(losses)],
    ["Win rate", played ? `${Math.round((wins / played) * 100)}%` : "0%"],
  ];

  return (
    <AppShell>
      <main className="mx-auto grid max-w-6xl gap-4 px-4 py-5 sm:py-8 md:grid-cols-[340px_1fr] md:items-start">
        <div className="space-y-4">
          <section className="card p-5">
            <div className="flex items-center gap-4">
              <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#ff4fa3] to-[#6d3df0] text-xl font-semibold">
                {email.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <h1 className="truncate font-semibold">{email}</h1>
                <p className="text-sm text-muted">Player ID {playerId}</p>
              </div>
            </div>
            <div className="mt-5 border-t border-white/10 pt-4">
              <div className="text-sm text-muted">Balance</div>
              <div className="mt-1 flex items-center gap-2 text-3xl font-bold tabular-nums">
                <Coin className="h-7 w-7" />
                {fmt(balance)}
              </div>
            </div>
          </section>

          <dl className="card divide-y divide-white/10 px-5">
            {stats.map(([label, value]) => (
              <div key={label} className="flex justify-between py-3 text-sm">
                <dt className="text-muted">{label}</dt>
                <dd className="font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>

          {/* AuthGuard sends the user to /login once signed out. */}
          <button
            type="button"
            onClick={logout}
            className="btn-secondary w-full gap-2"
          >
            <Icon name="logout" />
            Sign out
          </button>
        </div>

        <section className="card p-5">
          <h2 className="font-semibold">Round history</h2>
          <RoundList rounds={rounds} />
        </section>
      </main>
    </AppShell>
  );
}
