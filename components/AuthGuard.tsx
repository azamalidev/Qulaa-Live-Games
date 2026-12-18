"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useGameStore } from "@/lib/store";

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

  if (loading || !profile) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted">
        Loading…
      </div>
    );
  }
  return <>{children}</>;
}
