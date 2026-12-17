"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useGameStore } from "@/lib/store";
import Logo from "@/components/Logo";

const inputClass =
  "mt-1.5 w-full rounded-xl border border-white/15 bg-black/35 px-4 py-3 text-base outline-none placeholder:text-[#7d6ba8] focus:border-gold";

export default function LoginPage() {
  const router = useRouter();
  const login = useGameStore((s) => s.login);
  const loginAsGuest = useGameStore((s) => s.loginAsGuest);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (login(email, password)) router.push("/games");
    else setError("Email or password is incorrect.");
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-5 py-10">
      <Logo large />
      <div className="card mt-8 w-full max-w-sm p-6">
        <h1 className="text-xl font-semibold">Sign in</h1>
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
            <p role="alert" className="text-sm text-loss">
              {error}
            </p>
          )}
          <button type="submit" className="btn-primary w-full">
            Sign in
          </button>
        </form>
        <button
          type="button"
          onClick={() => {
            loginAsGuest();
            router.push("/games");
          }}
          className="btn-secondary mt-3 w-full"
        >
          Use demo account
        </button>
      </div>
    </main>
  );
}
