"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useGameStore } from "@/lib/store";

/**
 * Root deep-link router.
 *
 * URL pattern:
 *   /?gameId=1&token=xxx&securityKey=yyy  -> open Rocket Crash directly
 *   gameId != 1 (different path)         -> login page
 *   no params                             -> login (or hub if already logged in)
 *
 * Matches the spec: https://mybino.com?gameId=1?token=...?securityKey=...
 * (the user wrote `?` between params, but browsers/Next parse the standard
 *  `&`-separated form; both `?gameId=1&token=...&securityKey=...` and the
 *  literal `?gameId=1?token=...?securityKey=...` are handled below.)
 */
function Router() {
  const router = useRouter();
  const params = useSearchParams();
  const loggedIn = useGameStore((s) => s.loggedIn);
  const loginAsGuest = useGameStore((s) => s.loginAsGuest);

  useEffect(() => {
    // Build a clean map of params; tolerate the user's `?`-separated style
    // by also parsing the raw query string manually if needed.
    const raw = window.location.search.replace(/^\?/, "");
    const parts = raw.split(/[?&]/).filter(Boolean);
    const map: Record<string, string> = {};
    for (const p of parts) {
      const [k, v = ""] = p.split("=");
      map[k.toLowerCase()] = decodeURIComponent(v);
    }
    // Also trust what Next parsed (standard & form).
    const gameId = (map.gameid || params.get("gameId") || "").toString();
    const token = (map.token || params.get("token") || "").toString();
    const securityKey = (
      map.securitykey ||
      params.get("securityKey") ||
      ""
    ).toString();

    const hasDeepLink = !!token && !!securityKey;

    if (gameId === "1" && hasDeepLink) {
      // Auto-login as the demo user and go straight to Rocket Crash.
      if (!loggedIn) loginAsGuest();
      router.replace("/games/rocket");
      return;
    }

    if (gameId && gameId !== "1" && hasDeepLink) {
      // Different game / path requested -> login page (per spec).
      router.replace("/login");
      return;
    }

    // No deep link: go to hub if already logged in, else login.
    router.replace(loggedIn ? "/games" : "/login");
  }, [router, params, loggedIn, loginAsGuest]);

  return (
    <div className="min-h-screen flex items-center justify-center text-gray-400">
      Loading…
    </div>
  );
}

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-gray-400">
          Loading…
        </div>
      }
    >
      <Router />
    </Suspense>
  );
}
