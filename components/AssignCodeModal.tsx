"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import BarcodeScanner from "./BarcodeScanner";
import type { ProductWithStock } from "@/types/db";

interface Props {
  open: boolean;
  product: ProductWithStock | null;
  onClose: () => void;
  onDone:  () => void;
}

export default function AssignCodeModal({ open, product, onClose, onDone }: Props) {
  const [codigo, setCodigo] = useState("");
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!open || !product) return null;
  const sb = getSupabaseBrowser();

  async function guardar() {
    if (!codigo.trim()) { toast.error("Ingresá un código"); return; }
    setSaving(true);
    const { error } = await sb.from("products")
      .update({ codigo_barra: codigo.trim() })
      .eq("id", product!.product_id);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Código asignado");
    onDone();
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-end sm:place-items-center bg-ink-900/40">
      <div className="w-full sm:max-w-md bg-paper-50 rounded-t-3xl sm:rounded-3xl p-5 pb-8 shadow-soft">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-display text-xl">Asignar código</h2>
          <button onClick={onClose} className="p-2 -mr-2"><X size={20}/></button>
        </div>
        <p className="text-sm text-ink-700">{product.nombre}</p>

        <div className="mt-4">
          <label className="text-sm font-medium text-ink-700">Código de barra</label>
          <input
            className="input mt-1"
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
            placeholder="Escanear o tipear"
          />
        </div>

        {scanning ? (
          <div className="mt-4">
            <BarcodeScanner
              onDetected={(code) => { setCodigo(code); setScanning(false); }}
            />
            <button className="btn-secondary w-full mt-2" onClick={() => setScanning(false)}>
              Cancelar escaneo
            </button>
          </div>
        ) : (
          <button className="btn-secondary w-full mt-3" onClick={() => setScanning(true)}>
            Escanear con cámara
          </button>
        )}

        <button className="btn-primary w-full mt-5" onClick={guardar} disabled={saving}>
          {saving ? "Guardando…" : "Guardar código"}
        </button>
      </div>
    </div>
  );
}
