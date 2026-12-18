"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Logo from "@/components/Logo";
import { supabaseBrowser } from "@/lib/supabase/client";

const inputClass =
  "mt-1.5 w-full rounded-xl border border-white/15 bg-black/35 px-4 py-3 text-base outline-none placeholder:text-[#7d6ba8] focus:border-gold";

const LINK_ERRORS: Record<string, string> = {
  link: "That game link has expired. Open the game again from the app, or sign in here.",
  account: "We could not sign you in from the app. Please sign in here.",
};

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(LINK_ERRORS[params.get("error") ?? ""] ?? "");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error } = await supabaseBrowser().auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setBusy(false);
    if (error) {
      setError(
        error.message === "Invalid login credentials"
          ? "Email or password is incorrect."
          : error.message
      );
      return;
    }
    // Admins land on their dashboard; players on the games.
    const next = params.get("next");
    let home = "/games";
    if (!next?.startsWith("/")) {
      const { data } = await supabaseBrowser().rpc("game_is_admin");
      if (data === true) home = "/admin";
    }
    router.replace(next?.startsWith("/") ? next : home);
    router.refresh();
  }

  return (
    <div className="card mt-8 w-full max-w-sm p-6">
      <h1 className="text-xl font-semibold">Sign in</h1>
      <p className="mt-1 text-sm text-muted">Use your Qulaa Live account.</p>
      <form onSubmit={onSubmit} className="mt-5 space-y-4">
        <label className="block text-sm font-medium">
          Email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="username"
            className={inputClass}
          />
        </label>
        <label className="block text-sm font-medium">
          Password
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            className={inputClass}
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-[#ff97a2]">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-5 py-10">
      <Logo large />
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}
