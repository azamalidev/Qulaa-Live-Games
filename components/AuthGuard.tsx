"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useGameStore } from "@/lib/store";

/** How often to pick up games an admin has shown or hidden. */
const HIDDEN_MS = 15_000;

/** Loads the signed-in player; sends anyone signed out to the login page. */
export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const profile = useGameStore((s) => s.profile);
  const loading = useGameStore((s) => s.loading);
  const loadProfile = useGameStore((s) => s.loadProfile);

  useEffect(() => {
    loadProfile().then((p) => {
      if (!p) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    });
  }, [loadProfile, router, pathname]);

  const loadHiddenGames = useGameStore((s) => s.loadHiddenGames);
  const signedIn = profile !== null;
  useEffect(() => {
    if (!signedIn) return;
    const refresh = () => {
      if (!document.hidden) loadHiddenGames();
    };
    const id = setInterval(refresh, HIDDEN_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [signedIn, loadHiddenGames]);

  if (loading || !profile) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted">
        Loading…
      </div>
    );
  }
  return <>{children}</>;
}
