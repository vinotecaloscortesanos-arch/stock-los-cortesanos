"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { toast } from "sonner";
import BarcodeScanner from "@/components/BarcodeScanner";

export default function NuevoProductoPage() {
  const router = useRouter();
  const params = useSearchParams();
  const sb = getSupabaseBrowser();
  const [nombre, setNombre] = useState("");
  const [sku, setSku]       = useState("");
  const [categoria, setCategoria] = useState("");
  const [marca, setMarca]   = useState("");
  const [codigo, setCodigo] = useState(params.get("codigo") ?? "");
  const [upc, setUpc]       = useState(6);
  const [stockMin, setStockMin] = useState(0);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (params.get("codigo")) toast.info("Código pre-cargado desde el escáner");
  }, [params]);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!nombre.trim()) { toast.error("El nombre es obligatorio"); return; }
    setSaving(true);
    const { error } = await sb.from("products").insert({
      nombre: nombre.trim(),
      sku: sku.trim() || null,
      categoria: categoria.trim() || null,
      marca: marca.trim() || null,
      codigo_barra: codigo.trim() || null,
      unidades_por_caja: Number(upc) || 6,
      stock_minimo: Number(stockMin) || 0,
    });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Producto creado");
    router.replace("/dashboard");
  }

  return (
    <div className="px-5 pt-4 pb-8">
      <h1 className="font-display text-2xl">Nuevo producto</h1>
      <p className="text-sm text-ink-500">Se creará en ambas sucursales con stock 0.</p>

      <form onSubmit={guardar} className="card p-4 mt-4 space-y-4">
        <Field label="Nombre *" value={nombre} onChange={setNombre} placeholder="Malbec Reserva 750cc"/>
        <Field label="SKU"      value={sku}    onChange={setSku}    placeholder="MR-750"/>
        <Field label="Categoría" value={categoria} onChange={setCategoria} placeholder="Vino tinto"/>
        <Field label="Marca / Bodega" value={marca} onChange={setMarca} placeholder="Bodega Norte"/>

        <div>
          <label className="text-sm font-medium text-ink-700">Código de barra</label>
          <div className="flex gap-2 mt-1">
            <input className="input" value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder="Escanear o tipear"/>
            <button type="button" className="btn-secondary" onClick={() => setScanning(s => !s)}>
              {scanning ? "Cerrar" : "Escanear"}
            </button>
          </div>
          {scanning && (
            <div className="mt-3">
              <BarcodeScanner onDetected={(c) => { setCodigo(c); setScanning(false); }}/>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <NumberField label="Unidades por caja" value={upc} onChange={setUpc} min={1}/>
          <NumberField label="Stock mínimo"      value={stockMin} onChange={setStockMin} min={0}/>
        </div>

        <button className="btn-primary w-full" disabled={saving}>
          {saving ? "Guardando…" : "Crear producto"}
        </button>
      </form>
    </div>
  );
}

function Field({ label, value, onChange, placeholder }:
{ label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div>
      <label className="text-sm font-medium text-ink-700">{label}</label>
      <input className="input mt-1" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}/>
    </div>
  );
}
function NumberField({ label, value, onChange, min = 0 }:
{ label: string; value: number; onChange: (v: number) => void; min?: number }) {
  return (
    <div>
      <label className="text-sm font-medium text-ink-700">{label}</label>
      <input
        className="input mt-1"
        type="number" inputMode="numeric" min={min}
        value={value}
        onChange={(e) => onChange(Math.max(min, parseInt(e.target.value || String(min))))}
      />
    </div>
  );
}
