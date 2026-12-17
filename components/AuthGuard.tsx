"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useGameStore } from "@/lib/store";

/**
 * Wraps any page that requires a logged-in user.
 * If not logged in, redirects to /login.
 * Renders a fallback while checking (zustand-persist hydrates on the client).
 */
export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const loggedIn = useGameStore((s) => s.loggedIn);
  const [hasHydrated, setHasHydrated] = useState(false);

  useEffect(() => {
    const persist = useGameStore.persist;
    if (!persist) {
      setHasHydrated(true);
      return;
    }

    const unsubscribe = persist.onFinishHydration(() => setHasHydrated(true));
    if (persist.hasHydrated()) setHasHydrated(true);
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (hasHydrated && !loggedIn) {
      router.replace("/login");
    }
  }, [hasHydrated, loggedIn, router]);

  if (!hasHydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-400">
        Loading…
      </div>
    );
  }

  if (!loggedIn) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-400">
        Redirecting to login…
      </div>
    );
  }

  return <>{children}</>;
}
