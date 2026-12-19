"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Avatar from "@/components/Avatar";
import { Icon, type IconName } from "@/components/Icons";
import Logo from "@/components/Logo";
import { useGameStore } from "@/lib/store";

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/admin", label: "Dashboard", icon: "chart" },
  { href: "/admin/games", label: "Games", icon: "grid" },
  { href: "/profile", label: "Profile", icon: "user" },
];

/** Admin layout: a side bar on computers, a top bar and tabs on phones. */
export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const profile = useGameStore((s) => s.profile);
  const signOut = useGameStore((s) => s.signOut);
  const name = profile?.displayName || profile?.email || "Admin";
  const current = (href: string) => (pathname === href ? "page" : undefined);

  async function leave() {
    await signOut();
    router.replace("/login");
  }

  return (
    <div className="min-h-screen bg-[#150a2e]/75 lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col overflow-y-auto border-r border-white/10 bg-[#170b33] lg:flex">
        <Link href="/admin" className="px-6 pb-7 pt-6">
          <Logo />
        </Link>
        <nav aria-label="Admin" className="space-y-1 px-3">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={current(n.href)}
              className={`flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
                current(n.href)
                  ? "bg-gold text-bg"
                  : "text-[#d9cdf5] hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon name={n.icon} />
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="mt-auto space-y-1 px-3 pb-4 pt-8 text-sm font-medium text-[#d9cdf5]">
          <button
            type="button"
            onClick={leave}
            className="flex h-11 w-full items-center gap-3 rounded-lg px-3 transition-colors hover:bg-white/10 hover:text-white"
          >
            <Icon name="logout" />
            Sign out
          </button>
          <Link
            href="/profile"
            className="!mt-3 flex items-center gap-3 border-t border-white/10 px-3 pt-4"
          >
            <Avatar src={profile?.photoUrl} name={name} />
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-white">{name}</span>
              <span className="text-xs font-normal text-muted">Admin</span>
            </span>
          </Link>
        </div>
      </aside>

      <header className="sticky top-0 z-40 flex h-14 items-center border-b border-white/10 bg-[#170b33] px-4 lg:hidden">
        <Link href="/admin">
          <Logo />
        </Link>
      </header>

      {children}

      <div className="h-20 lg:hidden" />
      <nav
        aria-label="Admin"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-white/10 bg-[#170b33] pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {NAV.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            aria-current={current(n.href)}
            className={`flex flex-col items-center gap-1 py-2.5 text-xs font-medium ${
              current(n.href) ? "text-gold" : "text-muted"
            }`}
          >
            <Icon name={n.icon} className="h-6 w-6" />
            {n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
