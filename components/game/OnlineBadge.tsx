"use client";

import { useEffect, useState } from "react";
import { fmt } from "@/lib/format";
import { rpc } from "@/lib/game";
import { useGameStore } from "@/lib/store";
import { supabaseBrowser } from "@/lib/supabase/client";
import Avatar from "../Avatar";

type Person = { name: string | null; photo: string | null };
type Recent = { week: number; latest: Person[] };

const REFRESH_MS = 20_000;

/** Other browsers send these addresses, so only load pictures from our hosts. */
function safePhoto(photo: unknown) {
  if (typeof photo !== "string") return null;
  try {
    const { protocol, host } = new URL(photo);
    const ours = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).host;
    const known = host === ours || host.endsWith(".googleusercontent.com");
    return protocol === "https:" && known ? photo : null;
  } catch {
    return null;
  }
}

/** Same key for one person's tabs, so they count once; hides the user id. */
async function presenceKey(userId: string) {
  // No crypto.subtle on plain http, for example a phone opening a dev server.
  if (!globalThis.crypto?.subtle) return Math.random().toString(36).slice(2);
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`web-game:${userId}`)
  );
  return Array.from(new Uint8Array(hash).slice(0, 12), (b) =>
    b.toString(16).padStart(2, "0")
  ).join("");
}

/** Blinking green point. Only for people who are online right now. */
function LivePoint({ className = "relative" }: { className?: string }) {
  return (
    <span className={`h-2.5 w-2.5 ${className}`} aria-hidden>
      <span className="absolute inset-0 rounded-full bg-win motion-safe:animate-ping" />
      <span className="absolute inset-0 rounded-full border border-black/60 bg-win motion-safe:animate-pulse" />
    </span>
  );
}

/**
 * Who has this game open right now: up to three photos and the number of
 * people, through Supabase Realtime presence. It rises and falls as they come
 * and go. While the player is alone it shows the real players of the last 7
 * days instead, without a number: a bare number here means people online now.
 * Never pad it, because players bet real coins on what they see here.
 * Private accounts are counted without a name or photo.
 */
export default function OnlineBadge({ game }: { game: string }) {
  const userId = useGameStore((s) => s.profile?.id);
  const [people, setPeople] = useState<Person[]>([]);
  const [recent, setRecent] = useState<Recent | null>(null);

  useEffect(() => {
    let alive = true;
    const load = () => {
      if (document.hidden) return;
      rpc<Recent>("game_players", { p_game: game })
        .then((r) => alive && setRecent(r))
        .catch(() => {}); // keep the last answer
    };
    load();
    const id = setInterval(load, REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [game]);

  useEffect(() => {
    if (!userId) return;
    const supabase = supabaseBrowser();
    let alive = true;
    let leave = () => {};

    (async () => {
      const [key, { data }] = await Promise.all([
        presenceKey(userId),
        supabase
          .from("users")
          .select("displayName, photoUrl, isPrivateAccount")
          .eq("id", userId)
          .single(),
      ]);
      if (!alive) return;
      const open = data && !data.isPrivateAccount;
      const me: Person = {
        name: open ? data.displayName : null,
        photo: open ? data.photoUrl : null,
      };
      const channel = supabase.channel(`web-game:${game}`, {
        config: { presence: { key } },
      });
      leave = () => void supabase.removeChannel(channel);
      channel
        .on("presence", { event: "sync" }, () => {
          if (!alive) return;
          const state = channel.presenceState<Person>();
          setPeople(
            Object.values(state).map(([p]) => ({
              name: typeof p.name === "string" ? p.name : null,
              photo: safePhoto(p.photo),
            }))
          );
        })
        .subscribe((status) => {
          if (!alive) return;
          if (status === "SUBSCRIBED") void channel.track(me);
          else setPeople([]);
        });
    })().catch(() => {}); // only a badge: the game works without it

    return () => {
      alive = false;
      leave();
    };
  }, [game, userId]);

  const past = people.length < 2 && recent?.latest.length ? recent : null;
  if (!past && !people.length) return null;
  const photosFirst = (list: Person[]) =>
    [...list].sort((a, b) => Number(!a.photo) - Number(!b.photo));
  // Alone: two recent players, then the player, who alone gets the green point.
  const me = people[0];
  const faces = past
    ? [
        ...photosFirst(past.latest.filter((p) => p.name !== me?.name)).slice(0, me ? 2 : 3),
        ...(me ? [me] : []),
      ]
    : photosFirst(people).slice(0, 3);
  return (
    <div
      role="img"
      aria-label={past ? `${past.week} played in the last 7 days` : `${people.length} online now`}
      className={`pointer-events-none absolute bottom-2 right-2 flex items-center gap-2 rounded-full bg-black/60 py-1 pl-1 text-xs font-semibold tabular-nums ${
        past ? "pr-1" : "pr-3"
      }`}
    >
      <span className="flex -space-x-2.5">
        {faces.map((p, i) => (
          <span key={p.photo ?? i} className="relative">
            <Avatar src={p.photo} name={p.name} className="h-6 w-6" />
            {past && p === me && <LivePoint className="absolute -right-0.5 -top-0.5" />}
          </span>
        ))}
      </span>
      {!past && (
        <>
          <LivePoint />
          {fmt(people.length)}
        </>
      )}
    </div>
  );
}
