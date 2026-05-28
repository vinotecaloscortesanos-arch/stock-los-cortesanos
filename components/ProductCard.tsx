"use client";

import Link from "next/link";
import { Plus, Minus, Pencil, ScanLine } from "lucide-react";
import type { ProductWithStock } from "@/types/db";
import { estadoStyle } from "@/lib/stock";

interface Props {
  item: ProductWithStock;
  onSumar:   (p: ProductWithStock) => void;
  onRestar:  (p: ProductWithStock) => void;
  onCodigo:  (p: ProductWithStock) => void;
}

export default function ProductCard({ item, onSumar, onRestar, onCodigo }: Props) {
  const est = estadoStyle(item.estado);

  return (
    <article className="card p-4 rise">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-[17px] leading-tight truncate">{item.nombre}</h3>
          <p className="text-xs text-ink-500 mt-0.5">
            {[item.sku, item.marca, item.categoria].filter(Boolean).join(" · ") || "Sin datos"}
          </p>
        </div>
        <span className={`chip ${est.cls}`}>{est.label}</span>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <Stat label="Botellas"      value={item.stock_botellas}/>
        <Stat label="Cajas"         value={item.stock_cajas}/>
        <Stat label="Total unid."   value={item.total_unidades}/>
      </div>
      <p className="mt-1 text-[11px] text-ink-500">
        {item.unidades_por_caja} unid/caja
      </p>

      <div className="mt-3 flex items-center gap-2">
        <button onClick={() => onSumar(item)}
                className="btn-primary flex-1" aria-label="Sumar stock">
          <Plus size={18}/> Sumar
        </button>
        <button onClick={() => onRestar(item)}
                className="btn-secondary flex-1" aria-label="Restar stock">
          <Minus size={18}/> Restar
        </button>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <Link href={`/dashboard/producto/${item.product_id}`}
              className="btn-ghost flex-1 text-sm">
          <Pencil size={16}/> Editar
        </Link>
        <button onClick={() => onCodigo(item)} className="btn-ghost flex-1 text-sm">
          <ScanLine size={16}/> {item.codigo_barra ? "Reasignar código" : "Asignar código"}
        </button>
      </div>
    </article>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-paper-100 rounded-xl p-2 text-center">
      <p className="text-[10px] uppercase tracking-wider text-ink-500">{label}</p>
      <p className="font-display text-lg leading-none mt-0.5">{value}</p>
    </div>
  );
}
