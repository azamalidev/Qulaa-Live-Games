"use client";

import AppShell from "@/components/AppShell";
import { PERIODS } from "@/lib/admin";
import { useGameStore } from "@/lib/store";

/** Page frame for admin pages: admin check, title and an optional period picker. */
export default function AdminFrame({
  title,
  subtitle,
  days,
  onDays,
  children,
}: {
  title: string;
  subtitle?: string;
  days?: number;
  onDays?: (d: number) => void;
  children: React.ReactNode;
}) {
  const isAdmin = useGameStore((s) => s.isAdmin);

  return (
    <AppShell>
      <main className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:py-8">
        {isAdmin === false && (
          <p className="card p-8 text-center text-muted">This page is for admins only.</p>
        )}
        {isAdmin && (
          <>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold">{title}</h1>
                {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
              </div>
              {days !== undefined && onDays && (
                <div
                  className="flex gap-1 rounded-xl border border-white/15 bg-black/35 p-1"
                  role="group"
                  aria-label="Period"
                >
                  {PERIODS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={days === d}
                      onClick={() => onDays(d)}
                      className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                        days === d ? "bg-white/15" : "text-muted hover:text-white"
                      }`}
                    >
                      {d === 1 ? "Today" : `${d} days`}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {children}
          </>
        )}
      </main>
    </AppShell>
  );
}
