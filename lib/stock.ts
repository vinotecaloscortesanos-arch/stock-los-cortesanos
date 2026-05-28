import type { StockStatus } from "@/types/db";

export function totalUnidades(
  stock_botellas: number,
  stock_cajas: number,
  unidades_por_caja: number,
) {
  return stock_botellas + stock_cajas * unidades_por_caja;
}

export function estadoStock(
  total: number,
  minimo: number,
): StockStatus {
  if (total === 0) return "sin_stock";
  if (total <= minimo) return "critico";
  return "ok";
}

export function estadoStyle(estado: StockStatus) {
  switch (estado) {
    case "ok":         return { label: "OK",        cls: "bg-ok/10 text-ok"           };
    case "critico":    return { label: "Crítico",   cls: "bg-warn/10 text-warn"       };
    case "sin_stock":  return { label: "Sin stock", cls: "bg-danger/10 text-danger"   };
  }
}

export function fmtFecha(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString("es-AR", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}
