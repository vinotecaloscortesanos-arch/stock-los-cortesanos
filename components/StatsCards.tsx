"use client";

import type { ProductWithStock } from "@/types/db";
import { Package, ScanBarcode, AlertTriangle, XCircle, Layers } from "lucide-react";

interface Props { items: ProductWithStock[]; }

export default function StatsCards({ items }: Props) {
  const totalUnidades = items.reduce((s, i) => s + i.total_unidades, 0);
  const totalProductos = items.length;
  const conCodigo = items.filter(i => i.codigo_barra || i.codigo_qr).length;
  const criticos = items.filter(i => i.estado === "critico").length;
  const sinStock = items.filter(i => i.estado === "sin_stock").length;

  type Card = { label: string; value: number | string; icon: any; tone?: "warn" | "danger" };
  const cards: Card[] = [
    { label: "Unidades totales",  value: totalUnidades.toLocaleString("es-AR"), icon: Layers },
    { label: "Productos",         value: totalProductos,  icon: Package },
    { label: "Con código",        value: conCodigo,       icon: ScanBarcode },
    { label: "Críticos",          value: criticos,        icon: AlertTriangle, tone: "warn" },
    { label: "Sin stock",         value: sinStock,        icon: XCircle,       tone: "danger" },
  ];

  return (
    <div className="px-5 mt-4">
      <div className="grid grid-cols-2 gap-2">
        {cards.map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="card p-3 flex items-center gap-3 rise">
            <div className={`w-9 h-9 rounded-xl grid place-items-center ${
              tone === "warn"   ? "bg-warn/10 text-warn"
            : tone === "danger" ? "bg-danger/10 text-danger"
            :                     "bg-paper-100 text-ink-700"
            }`}>
              <Icon size={16}/>
            </div>
            <div>
              <p className="text-xs text-ink-500 leading-none">{label}</p>
              <p className="font-display text-xl leading-tight">{value}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
