"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface UIState {
  branchId: string | null;
  setBranchId: (id: string) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      branchId: null,
      setBranchId: (id) => set({ branchId: id }),
    }),
    { name: "lc-ui" },
  ),
);
