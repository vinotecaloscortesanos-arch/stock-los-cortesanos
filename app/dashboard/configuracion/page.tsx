"use client";

import { useProfile } from "@/hooks/useProfile";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { LogOut, User2, Building2 } from "lucide-react";

export default function ConfigPage() {
  const { profile, loading } = useProfile();
  const sb = getSupabaseBrowser();
  const router = useRouter();

  async function logout() {
    await sb.auth.signOut();
    router.replace("/login");
  }

  return (
    <div className="px-5 pt-4">
      <h1 className="font-display text-2xl">Configuración</h1>

      {loading ? (
        <p className="text-ink-500 mt-4">Cargando…</p>
      ) : profile ? (
        <div className="card p-4 mt-4 space-y-3">
          <Row icon={User2} label="Nombre" value={profile.nombre}/>
          <Row icon={User2} label="Email"  value={profile.email}/>
          <Row icon={Building2} label="Rol" value={
            profile.rol === "admin" ? "Administrador" :
            profile.rol === "encargado" ? "Encargado" : "Empleado"
          }/>
        </div>
      ) : null}

      <button onClick={logout} className="btn-danger w-full mt-4">
        <LogOut size={18}/> Cerrar sesión
      </button>
    </div>
  );
}

function Row({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="w-9 h-9 rounded-xl bg-paper-100 grid place-items-center">
        <Icon size={16} className="text-ink-700"/>
      </div>
      <div>
        <p className="text-xs text-ink-500">{label}</p>
        <p className="font-medium">{value}</p>
      </div>
    </div>
  );
}
