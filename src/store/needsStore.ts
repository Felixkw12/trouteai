"use client";

import { create } from "zustand";

/** How many rows Home's Needs you group shows. Home sets it; the menu and the phone bar show it
    on the Home item (hidden at 0). */
interface NeedsState {
  count: number;
  setCount: (count: number) => void;
}

export const useNeedsStore = create<NeedsState>((set) => ({
  count: 0,
  setCount: (count) => set({ count: Math.max(0, Math.floor(count) || 0) }),
}));
