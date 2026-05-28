"use client";

import Header from "./Header";
import BottomNav from "./BottomNav";
import type { Branch, Profile } from "@/types/db";

interface Props {
  profile: Profile | null;
  branches: Branch[];
  children: React.ReactNode;
}

export default function DashboardShell({ profile, branches, children }: Props) {
  const isAdmin = profile?.rol === "admin";
  return (
    <div className="min-h-screen pb-20">
      <Header branches={branches} />
      <main className="pb-4">{children}</main>
      <BottomNav isAdmin={isAdmin || profile?.rol === "encargado"} />
    </div>
  );
}
