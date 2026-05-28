"use client";

import { useEffect, useState } from "react";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { useProfile } from "@/hooks/useProfile";
import { useBranches } from "@/hooks/useBranches";
import { toast } from "sonner";
import type { Profile, UserRole } from "@/types/db";
import { ShieldAlert } from "lucide-react";

export default function UsuariosPage() {
  const sb = getSupabaseBrowser();
  const { profile } = useProfile();
  const branches = useBranches();
  const [users, setUsers] = useState<Profile[]>([]);

  useEffect(() => {
    if (profile?.rol !== "admin") return;
    (async () => {
      const { data } = await sb.from("profiles").select("*").order("nombre");
      if (data) setUsers(data as Profile[]);
    })();
  }, [profile?.rol, sb]);

  if (profile && profile.rol !== "admin") {
    return (
      <div className="px-5 pt-8 text-center">
        <ShieldAlert size={32} className="mx-auto text-warn"/>
        <h2 className="font-display text-xl mt-2">Acceso restringido</h2>
        <p className="text-sm text-ink-500">Sólo los administradores pueden ver esta sección.</p>
      </div>
    );
  }

  async function actualizar(id: string, patch: Partial<Profile>) {
    const { error } = await sb.from("profiles").update(patch).eq("id", id);
    if (error) { toast.error(error.message); return; }
    setUsers(us => us.map(u => u.id === id ? { ...u, ...patch } as Profile : u));
    toast.success("Actualizado");
  }

  return (
    <div className="px-5 pt-4 pb-8">
      <h1 className="font-display text-2xl">Usuarios</h1>
      <p className="text-sm text-ink-500 mb-4">
        Los usuarios se crean desde el panel de Supabase Auth y aparecen acá automáticamente. Acá asignás rol y sucursal.
      </p>

      <ul className="space-y-2">
        {users.map(u => (
          <li key={u.id} className="card p-4 space-y-3">
            <div>
              <p className="font-medium">{u.nombre}</p>
              <p className="text-xs text-ink-500">{u.email}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select className="input"
                value={u.rol}
                onChange={(e) => actualizar(u.id, { rol: e.target.value as UserRole })}>
                <option value="admin">Administrador</option>
                <option value="encargado">Encargado</option>
                <option value="empleado">Empleado</option>
              </select>
              <select className="input"
                value={u.sucursal_principal ?? ""}
                onChange={(e) => actualizar(u.id, { sucursal_principal: e.target.value || null })}>
                <option value="">Sin sucursal asignada</option>
                {branches.map(b => <option key={b.id} value={b.id}>{b.ciudad}</option>)}
              </select>
            </div>
            <div className="flex items-center gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={u.activo}
                       onChange={(e) => actualizar(u.id, { activo: e.target.checked })}/>
                Activo
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={u.permitir_negativo}
                       onChange={(e) => actualizar(u.id, { permitir_negativo: e.target.checked })}/>
                Permitir stock negativo
              </label>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
