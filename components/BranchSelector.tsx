"use client";

import { useEffect } from "react";
import { useUIStore } from "@/lib/store";
import type { Branch } from "@/types/db";
import clsx from "clsx";

export default function BranchSelector({ branches }: { branches: Branch[] }) {
  const { branchId, setBranchId } = useUIStore();

  useEffect(() => {
    if (!branchId && branches[0]) setBranchId(branches[0].id);
  }, [branchId, branches, setBranchId]);

  if (branches.length === 0) return null;

  return (
    <div role="tablist" className="w-full p-1 bg-paper-100 rounded-full flex">
      {branches.map((b) => {
        const active = b.id === branchId;
        return (
          <button
            key={b.id}
            role="tab"
            aria-selected={active}
            onClick={() => setBranchId(b.id)}
            className={clsx(
              "flex-1 rounded-full text-sm py-2 transition font-medium",
              active ? "bg-ink-900 text-paper-50 shadow-soft"
                     : "text-ink-700 hover:text-ink-900",
            )}
          >
            {b.ciudad}
          </button>
        );
      })}
    </div>
  );
}
