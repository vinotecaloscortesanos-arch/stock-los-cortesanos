"use client";

import { useState } from "react";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { useBranches } from "@/hooks/useBranches";
import { Upload, FileSpreadsheet, CheckCircle2 } from "lucide-react";

type Row = Record<string, any>;

// Campos del modelo y candidatos de nombres de columna habituales en Excel
const FIELDS = [
  { key: "nombre_producto",   label: "Nombre",            candidates: ["nombre", "producto", "descripcion", "descripción", "nombre_producto"] },
  { key: "sku",               label: "SKU",               candidates: ["sku", "codigo_interno", "código interno"] },
  { key: "categoria",         label: "Categoría",         candidates: ["categoria", "categoría", "rubro", "tipo"] },
  { key: "marca",             label: "Marca / Bodega",    candidates: ["marca", "bodega"] },
  { key: "codigo_barra",      label: "Código de barra",   candidates: ["codigo_barra", "código de barra", "ean", "barcode"] },
  { key: "codigo_qr",         label: "Código QR",         candidates: ["codigo_qr", "qr"] },
  { key: "unidades_por_caja", label: "Unidades por caja", candidates: ["unidades_por_caja", "und x caja", "u por caja", "unidades"] },
  { key: "stock_minimo",      label: "Stock mínimo",      candidates: ["stock_minimo", "mínimo", "minimo"] },
  { key: "stock_botellas",    label: "Stock botellas",    candidates: ["stock_botellas", "botellas", "sueltas"] },
  { key: "stock_cajas",       label: "Stock cajas",       candidates: ["stock_cajas", "cajas"] },
] as const;
type FieldKey = typeof FIELDS[number]["key"];

export default function ImportarPage() {
  const sb = getSupabaseBrowser();
  const branches = useBranches();
  const [branchId, setBranchId] = useState<string>("");
  const [rows, setRows] = useState<Row[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<Record<FieldKey, string>>(emptyMapping());
  const [importing, setImporting] = useState(false);
  const [done, setDone] = useState<{ ok: number; err: number } | null>(null);

  function emptyMapping(): Record<FieldKey, string> {
    return FIELDS.reduce((acc, f) => ({ ...acc, [f.key]: "" }), {} as any);
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array" });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const json = XLSX.utils.sheet_to_json<Row>(ws, { defval: null });
    if (json.length === 0) { toast.error("Excel vacío"); return; }
    const hs = Object.keys(json[0]);
    setHeaders(hs);
    setRows(json);
    // autodetectar mapping
    const auto = autoMap(hs);
    setMapping(auto);
    setDone(null);
    toast.success(`${json.length} filas detectadas`);
  }

  function autoMap(hs: string[]): Record<FieldKey, string> {
    const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
    const found: Record<FieldKey, string> = emptyMapping();
    for (const f of FIELDS) {
      const hit = hs.find(h => f.candidates.some(c => norm(h) === norm(c)));
      if (hit) found[f.key] = hit;
    }
    return found;
  }

  async function importar() {
    if (!branchId) { toast.error("Elegí sucursal"); return; }
    if (!mapping.nombre_producto) { toast.error("Falta mapear Nombre"); return; }
    setImporting(true);
    let ok = 0, err = 0;
    for (const r of rows) {
      const params = {
        p_nombre:            valOf(r, mapping.nombre_producto)            ?? "Sin nombre",
        p_sku:               valOf(r, mapping.sku)               ?? null,
        p_categoria:         valOf(r, mapping.categoria)         ?? null,
        p_marca:             valOf(r, mapping.marca)             ?? null,
        p_codigo_barra:      valOf(r, mapping.codigo_barra)      ?? null,
        p_codigo_qr:         valOf(r, mapping.codigo_qr)         ?? null,
        p_unidades_por_caja: numOf(r, mapping.unidades_por_caja) ?? 6,
        p_stock_minimo:      numOf(r, mapping.stock_minimo)      ?? 0,
        p_branch_id:         branchId,
        p_stock_botellas:    numOf(r, mapping.stock_botellas)    ?? 0,
        p_stock_cajas:       numOf(r, mapping.stock_cajas)       ?? 0,
      };
      const { error } = await sb.rpc("upsert_product_with_stock", params);
      if (error) { err++; console.error(error); } else { ok++; }
    }
    setImporting(false);
    setDone({ ok, err });
    if (err === 0) toast.success(`Importadas ${ok} filas.`);
    else toast.error(`Importadas ${ok}, ${err} con error (ver consola).`);
  }

  return (
    <div className="px-5 pt-4">
      <h1 className="font-display text-2xl">Importar Excel</h1>
      <p className="text-sm text-ink-500">Subí el Excel de stock de una sucursal.</p>

      <section className="card p-4 mt-4">
        <label className="text-sm font-medium">Sucursal destino</label>
        <select className="input mt-1" value={branchId} onChange={e => setBranchId(e.target.value)}>
          <option value="">Seleccionar…</option>
          {branches.map(b => <option key={b.id} value={b.id}>{b.nombre}</option>)}
        </select>

        <label className="block mt-4">
          <span className="text-sm font-medium">Archivo .xlsx / .csv</span>
          <div className="mt-2 border-2 border-dashed border-paper-300 rounded-2xl p-6 text-center">
            <FileSpreadsheet className="mx-auto text-ink-500" size={28}/>
            <p className="text-sm text-ink-500 mt-2">Tocá para seleccionar</p>
            <input type="file" className="hidden" accept=".xlsx,.xls,.csv" onChange={onFile}/>
          </div>
        </label>
      </section>

      {headers.length > 0 && (
        <section className="card p-4 mt-4">
          <h2 className="font-display text-lg mb-2">Mapeo de columnas</h2>
          <p className="text-xs text-ink-500 mb-3">
            {rows.length} filas detectadas. Verificá que cada campo del sistema apunte a la columna correcta.
          </p>
          <div className="space-y-2">
            {FIELDS.map(f => (
              <div key={f.key} className="flex items-center gap-2">
                <span className="text-sm w-40 text-ink-700">{f.label}</span>
                <select
                  className="input"
                  value={mapping[f.key]}
                  onChange={(e) => setMapping(m => ({ ...m, [f.key]: e.target.value }))}
                >
                  <option value="">— ignorar —</option>
                  {headers.map(h => <option key={h} value={h}>{h}</option>)}
                </select>
              </div>
            ))}
          </div>

          <button className="btn-primary w-full mt-5"
                  onClick={importar} disabled={importing || !branchId}>
            <Upload size={18}/> {importing ? "Importando…" : `Importar ${rows.length} filas`}
          </button>

          {done && (
            <div className="mt-3 text-sm flex items-center gap-2">
              <CheckCircle2 className="text-ok" size={16}/>
              <span>{done.ok} importadas, {done.err} con error.</span>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function valOf(row: Row, col: string): string | null {
  if (!col) return null;
  const v = row[col];
  if (v === null || v === undefined || v === "") return null;
  return String(v).trim();
}
function numOf(row: Row, col: string): number | null {
  const v = valOf(row, col);
  if (v === null) return null;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? Math.trunc(n) : null;
}
