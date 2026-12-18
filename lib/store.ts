"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { supabaseBrowser } from "./supabase/client";

/** The signed-in player, from public.users. */
export interface Profile {
  id: string;
  email: string | null;
  displayName: string | null;
  displayId: string | null;
  photoUrl: string | null;
  totalCoins: number;
}

interface State {
  profile: Profile | null;
  /** Game admin (web panel); null until checked. */
  isAdmin: boolean | null;
  loading: boolean;
  /** Only this is kept in the browser; everything else comes from Supabase. */
  muted: boolean;

  loadProfile: () => Promise<Profile | null>;
  setBalance: (coins: number) => void;
  signOut: () => Promise<void>;
  toggleMuted: () => void;
}

export const useGameStore = create<State>()(
  persist(
    (set, get) => ({
      profile: null,
      isAdmin: null,
      loading: true,
      muted: false,

      loadProfile: async () => {
        const supabase = supabaseBrowser();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          set({ profile: null, isAdmin: false, loading: false });
          return null;
        }
        const [{ data }, admin] = await Promise.all([
          supabase
            .from("users")
            .select('id, email, displayName, displayId, photoUrl, totalCoins')
            .eq("id", user.id)
            .single(),
          supabase.rpc("game_is_admin"),
        ]);
        const profile: Profile = {
          id: user.id,
          email: data?.email ?? user.email ?? null,
          displayName: data?.displayName ?? null,
          displayId: data?.displayId ?? null,
          photoUrl: data?.photoUrl ?? null,
          totalCoins: Number(data?.totalCoins ?? 0),
        };
        set({ profile, isAdmin: admin.data === true, loading: false });
        return profile;
      },

      setBalance: (coins) => {
        const profile = get().profile;
        if (profile) set({ profile: { ...profile, totalCoins: coins } });
      },

      signOut: async () => {
        await supabaseBrowser().auth.signOut({ scope: "local" });
        set({ profile: null, isAdmin: null });
      },

      toggleMuted: () => set((s) => ({ muted: !s.muted })),
    }),
    {
      name: "qulaa-web",
      partialize: (s) => ({ muted: s.muted }),
    }
  )
);
