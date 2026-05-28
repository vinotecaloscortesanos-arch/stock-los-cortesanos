"use client";

import { useEffect, useMemo, useState } from "react";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { useBranches } from "@/hooks/useBranches";
import { fmtFecha } from "@/lib/stock";
import { ArrowUp, ArrowDown, Sliders, Upload, Package } from "lucide-react";
import clsx from "clsx";

type Row = {
  id: string;
  created_at: string;
  tipo_movimiento: string;
  tipo_unidad: string;
  cantidad: number;
  motivo: string | null;
  observacion: string | null;
  stock_anterior_botellas: number;
  stock_anterior_cajas: number;
  stock_nuevo_botellas: number;
  stock_nuevo_cajas: number;
  producto: { nombre: string; sku: string | null } | null;
  sucursal: { nombre: string; ciudad: string } | null;
  usuario: { nombre: string } | null;
};

export default function HistorialPage() {
  const sb = getSupabaseBrowser();
  const branches = useBranches();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  const [branchId, setBranchId] = useState<string>("");
  const [tipo, setTipo] = useState<string>("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    (async () => {
      setLoading(true);
      let q = sb.from("stock_movements")
        .select(`
          id, created_at, tipo_movimiento, tipo_unidad, cantidad, motivo, observacion,
          stock_anterior_botellas, stock_anterior_cajas,
          stock_nuevo_botellas, stock_nuevo_cajas,
          producto:products(nombre, sku),
          sucursal:branches(nombre, ciudad),
          usuario:profiles(nombre)
        `)
        .order("created_at", { ascending: false })
        .limit(200);
      if (branchId) q = q.eq("branch_id", branchId);
      if (tipo)     q = q.eq("tipo_movimiento", tipo);
      const { data, error } = await q;
      setLoading(false);
      if (!error && data) setRows(data as unknown as Row[]);
    })();
  }, [branchId, tipo, sb]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(r =>
      [r.producto?.nombre, r.producto?.sku, r.usuario?.nombre]
        .filter(Boolean).some(v => v!.toLowerCase().includes(q)));
  }, [rows, search]);

  return (
    <div className="px-5 pt-4">
      <h1 className="font-display text-2xl">Historial</h1>
      <p className="text-sm text-ink-500">Todos los movimientos registrados.</p>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <select className="input" value={branchId} onChange={e => setBranchId(e.target.value)}>
          <option value="">Todas las sucursales</option>
          {branches.map(b => <option key={b.id} value={b.id}>{b.ciudad}</option>)}
        </select>
        <select className="input" value={tipo} onChange={e => setTipo(e.target.value)}>
          <option value="">Todos los movimientos</option>
          <option value="suma">Sumas</option>
          <option value="resta">Restas</option>
          <option value="ajuste">Ajustes</option>
          <option value="importacion">Importaciones</option>
          <option value="apertura_caja">Apertura de caja</option>
        </select>
      </div>
      <input
        className="input mt-2"
        placeholder="Buscar por producto o usuario…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}/>

      <ul className="mt-4 space-y-2 pb-6">
        {loading ? (
          <p className="text-center text-ink-500 py-6 text-sm">Cargando…</p>
        ) : filtered.length === 0 ? (
          <p className="text-center text-ink-500 py-6 text-sm">Sin movimientos.</p>
        ) : filtered.map(r => <Item key={r.id} row={r}/>)}
      </ul>
    </div>
  );
}

function Item({ row }: { row: Row }) {
  const { Icon, color, sign, label } = movMeta(row.tipo_movimiento);
  return (
    <li className="card p-3 flex gap-3 items-start rise">
      <div className={clsx("w-9 h-9 rounded-xl grid place-items-center shrink-0", color)}>
        <Icon size={16}/>
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-medium text-sm leading-tight truncate">
          {row.producto?.nombre ?? "Producto eliminado"}
        </p>
        <p className="text-[11px] text-ink-500 mt-0.5">
          {row.usuario?.nombre ?? "Sistema"} · {row.sucursal?.ciudad ?? ""} · {fmtFecha(row.created_at)}
        </p>
        <p className="text-[12px] mt-1">
          <span className="font-medium">{label}</span> {sign}{row.cantidad} {row.tipo_unidad === "caja" ? "caja(s)" : "botella(s)"}
          {row.motivo && <span className="text-ink-500"> · {row.motivo}</span>}
        </p>
        {row.observacion && <p className="text-[11px] text-ink-500 mt-0.5">"{row.observacion}"</p>}
      </div>
    </li>
  );
}

function movMeta(tipo: string) {
  switch (tipo) {
    case "suma":          return { Icon: ArrowUp,   color: "bg-ok/10 text-ok",          sign: "+", label: "Sumó" };
    case "resta":         return { Icon: ArrowDown, color: "bg-danger/10 text-danger",  sign: "-", label: "Restó" };
    case "ajuste":        return { Icon: Sliders,   color: "bg-paper-200 text-ink-700", sign: "±", label: "Ajustó" };
    case "importacion":   return { Icon: Upload,    color: "bg-wine/10 text-wine",      sign: "+", label: "Importó" };
    case "apertura_caja": return { Icon: Package,   color: "bg-paper-200 text-ink-700", sign: "↻", label: "Abrió caja" };
    default:              return { Icon: Sliders,   color: "bg-paper-200 text-ink-700", sign: "",  label: tipo };
  }
}
