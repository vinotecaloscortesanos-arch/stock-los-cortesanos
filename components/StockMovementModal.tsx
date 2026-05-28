"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import type { ProductWithStock, UnitKind } from "@/types/db";
import { MOTIVOS_SUMA, MOTIVOS_RESTA } from "@/types/db";
import clsx from "clsx";

interface Props {
  open: boolean;
  modo: "suma" | "resta";
  product: ProductWithStock | null;
  branchId: string;
  branchNombre: string;
  onClose: () => void;
  onDone:  () => void;
}

export default function StockMovementModal({
  open, modo, product, branchId, branchNombre, onClose, onDone,
}: Props) {
  const [tipoUnidad, setTipoUnidad] = useState<UnitKind>("botella");
  const [cantidad, setCantidad]     = useState<number>(1);
  const [motivo, setMotivo]         = useState<string>(modo === "suma" ? MOTIVOS_SUMA[0] : MOTIVOS_RESTA[0]);
  const [observacion, setObs]       = useState("");
  const [saving, setSaving]         = useState(false);

  if (!open || !product) return null;
  const motivos = modo === "suma" ? MOTIVOS_SUMA : MOTIVOS_RESTA;
  const sb = getSupabaseBrowser();

  async function confirmar() {
    if (!cantidad || cantidad <= 0) { toast.error("Cantidad inválida"); return; }
    setSaving(true);
    const { error } = await sb.rpc("apply_stock_movement", {
      p_product_id:      product!.product_id,
      p_branch_id:       branchId,
      p_tipo_movimiento: modo,
      p_tipo_unidad:     tipoUnidad,
      p_cantidad:        cantidad,
      p_motivo:          motivo,
      p_observacion:     observacion || null,
    });
    setSaving(false);
    if (error) {
      toast.error(traducirError(error.message));
      return;
    }
    toast.success(modo === "suma" ? "Stock sumado" : "Stock restado");
    onDone();
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-end sm:place-items-center bg-ink-900/40">
      <div className="w-full sm:max-w-md bg-paper-50 rounded-t-3xl sm:rounded-3xl p-5 pb-8
                      shadow-soft animate-[rise_.25s_ease-out]">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-display text-xl">
            {modo === "suma" ? "Sumar stock" : "Restar stock"}
          </h2>
          <button onClick={onClose} className="p-2 -mr-2 text-ink-500" aria-label="Cerrar">
            <X size={20}/>
          </button>
        </div>

        <p className="text-sm text-ink-700 truncate">{product.nombre}</p>
        <p className="text-xs text-ink-500 mb-4">{branchNombre}</p>

        <div className="flex p-1 bg-paper-100 rounded-full">
          {(["botella","caja"] as UnitKind[]).map((u) => (
            <button key={u}
              onClick={() => setTipoUnidad(u)}
              className={clsx(
                "flex-1 py-2 rounded-full text-sm font-medium transition",
                tipoUnidad === u
                  ? "bg-ink-900 text-paper-50"
                  : "text-ink-700",
              )}>
              {u === "botella" ? "Botellas" : "Cajas cerradas"}
            </button>
          ))}
        </div>

        <div className="mt-4">
          <label className="text-sm font-medium text-ink-700">Cantidad</label>
          <div className="mt-1 flex items-center gap-2">
            <button className="btn-secondary !px-4" onClick={() => setCantidad(c => Math.max(1, c-1))}>−</button>
            <input
              type="number" inputMode="numeric" min={1}
              value={cantidad}
              onChange={e => setCantidad(Math.max(1, parseInt(e.target.value || "1")))}
              className="input text-center text-2xl font-display"/>
            <button className="btn-secondary !px-4" onClick={() => setCantidad(c => c+1)}>+</button>
          </div>
          {tipoUnidad === "caja" && (
            <p className="text-xs text-ink-500 mt-1">
              Equivale a {cantidad * product.unidades_por_caja} botellas
            </p>
          )}
        </div>

        <div className="mt-4">
          <label className="text-sm font-medium text-ink-700">Motivo</label>
          <select
            value={motivo}
            onChange={e => setMotivo(e.target.value)}
            className="input mt-1 appearance-none">
            {motivos.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>

        <div className="mt-4">
          <label className="text-sm font-medium text-ink-700">Observación (opcional)</label>
          <textarea
            value={observacion}
            onChange={e => setObs(e.target.value)}
            className="input mt-1 min-h-[64px]"
            placeholder="Notas…"
          />
        </div>

        <button
          onClick={confirmar}
          disabled={saving}
          className={clsx("w-full mt-5", modo === "suma" ? "btn-primary" : "btn-danger")}>
          {saving ? "Guardando…" : "Confirmar"}
        </button>
      </div>
    </div>
  );
}

function traducirError(msg: string) {
  if (msg.includes("stock_negativo")) return "No alcanza el stock. Pedile al administrador que habilite stock negativo.";
  if (msg.includes("usuario_no_autorizado")) return "Tu usuario no está activo.";
  if (msg.includes("cantidad_invalida")) return "Cantidad inválida.";
  return msg;
}
