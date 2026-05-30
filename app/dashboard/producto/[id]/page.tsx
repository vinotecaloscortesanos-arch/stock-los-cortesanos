"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { toast } from "sonner";
import type { Product } from "@/types/db";
import { ArchiveX, RotateCcw } from "lucide-react";
import { useProfile } from "@/hooks/useProfile";

export default function EditarProductoPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const sb = getSupabaseBrowser();
  const { profile } = useProfile();
  const [p, setP] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const { data, error } = await sb.from("products").select("*").eq("id", params.id).single();
      if (error) { toast.error(error.message); return; }
      setP(data as Product);
    })();
  }, [params.id, sb]);

  if (!p) return <div className="px-5 pt-6 text-ink-500">Cargando…</div>;

  function set<K extends keyof Product>(k: K, v: Product[K]) { setP({ ...p!, [k]: v }); }

  async function guardar() {
    setSaving(true);
    const { error } = await sb.from("products").update({
      nombre: p!.nombre, sku: p!.sku, categoria: p!.categoria, marca: p!.marca,
      codigo_barra: p!.codigo_barra, codigo_qr: p!.codigo_qr,
      unidades_por_caja: p!.unidades_por_caja, stock_minimo: p!.stock_minimo,
    }).eq("id", p!.id);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Guardado");
  }

  // Soft delete: marca el producto como inactivo.
  // No se borra de la base — el historial de movimientos sigue intacto.
  async function desactivar() {
    if (!confirm("¿Desactivar este producto? Dejará de aparecer en el listado y en el escáner. El historial se conserva. Podés reactivarlo después si querés.")) return;
    setSaving(true);
    const { error } = await sb.from("products").update({ activo: false }).eq("id", p!.id);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Producto desactivado");
    router.replace("/dashboard");
  }

  async function reactivar() {
    setSaving(true);
    const { error } = await sb.from("products").update({ activo: true }).eq("id", p!.id);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    setP({ ...p!, activo: true });
    toast.success("Producto reactivado");
  }

  const puedeDesactivar = profile?.rol === "admin" || profile?.rol === "encargado";

  return (
    <div className="px-5 pt-4 pb-8">
      <h1 className="font-display text-2xl">Editar producto</h1>
      {!p.activo && (
        <p className="mt-2 text-sm bg-warn/10 text-warn rounded-xl px-3 py-2">
          Este producto está desactivado. No aparece en el listado ni en el escáner.
        </p>
      )}

      <div className="card p-4 mt-4 space-y-4">
        <Field label="Nombre"          val={p.nombre ?? ""}        onChange={v => set("nombre", v)}/>
        <Field label="SKU"             val={p.sku ?? ""}           onChange={v => set("sku", v || null)}/>
        <Field label="Categoría"       val={p.categoria ?? ""}     onChange={v => set("categoria", v || null)}/>
        <Field label="Marca / Bodega"  val={p.marca ?? ""}         onChange={v => set("marca", v || null)}/>
        <Field label="Código de barra" val={p.codigo_barra ?? ""}  onChange={v => set("codigo_barra", v || null)}/>
        <Field label="Código QR"       val={p.codigo_qr ?? ""}     onChange={v => set("codigo_qr", v || null)}/>
        <div className="grid grid-cols-2 gap-3">
          <NumField label="Unidades por caja" val={p.unidades_por_caja} onChange={v => set("unidades_por_caja", v)} min={1}/>
          <NumField label="Stock mínimo"      val={p.stock_minimo}      onChange={v => set("stock_minimo", v)}     min={0}/>
        </div>

        <button className="btn-primary w-full" onClick={guardar} disabled={saving}>
          {saving ? "Guardando…" : "Guardar cambios"}
        </button>

        {puedeDesactivar && p.activo && (
          <button onClick={desactivar} disabled={saving} className="btn-danger w-full">
            <ArchiveX size={16}/> Desactivar producto
          </button>
        )}
        {puedeDesactivar && !p.activo && (
          <button onClick={reactivar} disabled={saving} className="btn-secondary w-full">
            <RotateCcw size={16}/> Reactivar producto
          </button>
        )}
      </div>
    </div>
  );
}
function Field({ label, val, onChange }: { label: string; val: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="text-sm font-medium text-ink-700">{label}</label>
      <input className="input mt-1" value={val} onChange={e => onChange(e.target.value)}/>
    </div>
  );
}
function NumField({ label, val, onChange, min = 0 }: { label: string; val: number; onChange: (v: number) => void; min?: number }) {
  return (
    <div>
      <label className="text-sm font-medium text-ink-700">{label}</label>
      <input className="input mt-1" type="number" min={min}
             value={val} onChange={e => onChange(Math.max(min, parseInt(e.target.value || "0")))}/>
    </div>
  );
}
// a