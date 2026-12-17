"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useGameStore } from "@/lib/store";
import { fmt } from "@/lib/format";
import AuthGuard from "./AuthGuard";
import Logo from "./Logo";
import { Coin, Icon, type IconName } from "./Icons";

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/games", label: "Games", icon: "home" },
  { href: "/games/rocket", label: "Play", icon: "rocket" },
  { href: "/profile", label: "Profile", icon: "user" },
];

/** Auth check, header and navigation shared by every signed-in page. */
export default function AppShell({
  children,
  title,
  hideTabs = false,
}: {
  children: React.ReactNode;
  /** When set, mobile shows a back arrow and this title instead of the logo. */
  title?: string;
  hideTabs?: boolean;
}) {
  const pathname = usePathname();
  const balance = useGameStore((s) => s.balance);
  const muted = useGameStore((s) => s.muted);
  const toggleMuted = useGameStore((s) => s.toggleMuted);

  return (
    <AuthGuard>
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#170b33]/70 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4 sm:h-16">
          {title && (
            <div className="flex items-center gap-1 md:hidden">
              <Link
                href="/games"
                aria-label="Back to games"
                className="-ml-2 grid h-10 w-10 place-items-center"
              >
                <Icon name="back" />
              </Link>
              <span className="font-semibold">{title}</span>
            </div>
          )}
          <Link href="/games" className={title ? "hidden md:block" : ""}>
            <Logo />
          </Link>
          <nav className="hidden gap-1 md:flex">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                aria-current={pathname === n.href ? "page" : undefined}
                className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                  pathname === n.href
                    ? "bg-white/15 text-white"
                    : "text-muted hover:text-white"
                }`}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <button
            type="button"
            onClick={toggleMuted}
            aria-label={muted ? "Turn sound on" : "Mute sound"}
            title={muted ? "Turn sound on" : "Mute sound"}
            className={`-mr-3 ml-auto grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/15 bg-white/10 transition-colors hover:bg-white/20 ${
              muted ? "text-muted" : "text-gold"
            }`}
          >
            <Icon name={muted ? "muted" : "sound"} />
          </button>
          <div
            className="flex items-center gap-2 rounded-full border border-gold/40 bg-black/35 px-3 py-1.5 text-sm font-semibold tabular-nums"
            title="Coin balance"
          >
            <Coin />
            {fmt(balance)}
          </div>
        </div>
      </header>

      {children}

      {!hideTabs && (
        <>
          <div className="h-20 md:hidden" />
          <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-white/10 bg-[#170b33]/80 backdrop-blur-xl pb-[env(safe-area-inset-bottom)] md:hidden">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                aria-current={pathname === n.href ? "page" : undefined}
                className={`flex flex-col items-center gap-1 py-2.5 text-xs font-medium ${
                  pathname === n.href ? "text-gold" : "text-muted"
                }`}
              >
                <Icon name={n.icon} className="h-6 w-6" />
                {n.label}
              </Link>
            ))}
          </nav>
        </>
      )}
    </AuthGuard>
  );
}
