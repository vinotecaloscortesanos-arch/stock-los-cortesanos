"use client";

import { Camera, Plus, Wine, LogOut } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import BranchSelector from "./BranchSelector";
import type { Branch } from "@/types/db";

interface Props { branches: Branch[]; }

export default function Header({ branches }: Props) {
  const router = useRouter();
  const sb = getSupabaseBrowser();

  async function logout() {
    await sb.auth.signOut();
    router.replace("/login");
  }

  return (
    <header className="px-5 pt-4 pb-3 bg-paper-50 sticky top-0 z-30 border-b border-paper-200">
      <div className="flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-ink-900 grid place-items-center">
            <Wine className="text-paper-50" size={18} />
          </div>
          <div className="leading-tight">
            <p className="font-display text-[15px]">Gestión de Stock</p>
            <p className="text-[11px] text-ink-500">Los Cortesanos</p>
          </div>
        </Link>

        <button onClick={logout} aria-label="Salir" className="p-2 -mr-2 text-ink-500">
          <LogOut size={18} />
        </button>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <BranchSelector branches={branches} />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Link href="/dashboard/scanner" className="btn-primary">
          <Camera size={18}/> Escanear
        </Link>
        <Link href="/dashboard/producto/nuevo" className="btn-secondary">
          <Plus size={18}/> Nuevo producto
        </Link>
      </div>
    </header>
  );
}
