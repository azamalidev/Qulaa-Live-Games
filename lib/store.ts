"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DUMMY_USER, verifyCredentials } from "./auth";

export interface Round {
  id: number; // finish time, ms
  bet: number;
  crash: number;
  cashout: number | null; // null = lost
  payout: number;
}

export interface GameState {
  loggedIn: boolean;
  email: string;
  playerId: string;
  balance: number;
  played: number;
  wins: number;
  losses: number;
  rounds: Round[]; // newest first
  muted: boolean;

  login: (email: string, password: string) => boolean;
  loginAsGuest: () => void;
  logout: () => void;
  toggleMuted: () => void;
  deduct: (amount: number) => void;
  settle: (round: Omit<Round, "id">) => void;
}

const MAX_ROUNDS = 30;
const money = (n: number) => Math.round(n * 100) / 100;

export const useGameStore = create<GameState>()(
  persist(
    (set) => ({
      loggedIn: false,
      email: DUMMY_USER.email,
      playerId: DUMMY_USER.playerId,
      balance: DUMMY_USER.initialBalance,
      played: 0,
      wins: 0,
      losses: 0,
      rounds: [],
      muted: false,

      login: (email, password) => {
        if (!verifyCredentials(email, password)) return false;
        set({ loggedIn: true, email: DUMMY_USER.email });
        return true;
      },

      loginAsGuest: () => set({ loggedIn: true, email: DUMMY_USER.email }),

      logout: () => set({ loggedIn: false }),

      toggleMuted: () => set((s) => ({ muted: !s.muted })),

      deduct: (amount) => set((s) => ({ balance: money(s.balance - amount) })),

      settle: (round) =>
        set((s) => ({
          balance: money(s.balance + round.payout),
          played: s.played + 1,
          wins: s.wins + (round.cashout === null ? 0 : 1),
          losses: s.losses + (round.cashout === null ? 1 : 0),
          rounds: [{ ...round, id: Date.now() }, ...s.rounds].slice(
            0,
            MAX_ROUNDS
          ),
        })),
    }),
    {
      // Key kept from the old brand so existing balances survive the rename.
      name: "mybino-store-v1",
      version: 1,
      migrate: (old) => ({
        ...(old as GameState),
        playerId: DUMMY_USER.playerId,
      }),
    }
  )
);
