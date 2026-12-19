"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import GameShowcase from "@/components/GameShowcase";
import { Icon } from "@/components/Icons";
import Logo from "@/components/Logo";
import { supabaseBrowser } from "@/lib/supabase/client";

const inputClass =
  "h-12 w-full rounded-lg border border-white/25 bg-surface px-3.5 text-base outline-none transition-colors placeholder:text-[#a08fca] hover:border-white/40 focus:border-gold";

const LINK_ERRORS: Record<string, string> = {
  link: "That game link has expired. Open the game again from the app, or sign in here.",
  account: "We could not sign you in from the app. Please sign in here.",
};

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
    <div className="w-full max-w-sm">
      <h1 className="text-2xl font-semibold lg:text-3xl">Sign in</h1>
      <p className="mt-1.5 text-sm text-white/80 lg:text-base">
        Use the same email and password as in the Qulaa Live app.
      </p>
      <form onSubmit={onSubmit} className="mt-6 space-y-4 lg:mt-8 lg:space-y-5">
        <label className="block text-sm font-medium">
          Email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="username"
            className={`mt-2 ${inputClass}`}
          />
        </label>
        <div className="text-sm font-medium">
          <label htmlFor="password">Password</label>
          <div className="relative mt-2">
            {/* Edge draws its own eye button; ours replaces it. */}
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              className={`${inputClass} pr-12 [&::-ms-reveal]:hidden`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((shown) => !shown)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-lg text-muted hover:text-white"
            >
              <Icon name={showPassword ? "eyeOff" : "eye"} />
            </button>
          </div>
        </div>
        {error && (
          <p role="alert" className="text-sm text-[#ff97a2]">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className="h-12 w-full rounded-lg bg-gold font-semibold text-bg transition-colors hover:bg-[#ffd568] disabled:opacity-60">
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col gap-6 p-4 pb-10 lg:grid lg:max-w-none lg:grid-cols-[1.15fr_1fr] lg:gap-0 lg:p-5">
      <div className="flex justify-center pt-2 lg:hidden">
        <Logo plain />
      </div>
      <GameShowcase />
      <section className="flex flex-col items-center lg:justify-center lg:px-10">
        <div className="mb-10 hidden w-full max-w-sm lg:block">
          <Logo plain />
        </div>
        <Suspense>
          <LoginForm />
        </Suspense>
      </section>
    </main>
  );
}
