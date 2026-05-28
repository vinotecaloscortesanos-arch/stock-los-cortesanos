"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useStock } from "@/hooks/useStock";
import { useBranches } from "@/hooks/useBranches";
import { useUIStore } from "@/lib/store";
import StatsCards from "@/components/StatsCards";
import ProductCard from "@/components/ProductCard";
import StockMovementModal from "@/components/StockMovementModal";
import AssignCodeModal from "@/components/AssignCodeModal";
import type { ProductWithStock } from "@/types/db";

export default function DashboardPage() {
  const branches = useBranches();
  const { branchId } = useUIStore();
  const { items, loading, reload } = useStock(branchId);
  const [query, setQuery] = useState("");

  const [modal, setModal] = useState<{
    type: "suma" | "resta" | "codigo" | null;
    product: ProductWithStock | null;
  }>({ type: null, product: null });

  const branchNombre =
    branches.find(b => b.id === branchId)?.nombre ?? "—";

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(p =>
      [p.nombre, p.sku, p.marca, p.categoria, p.codigo_barra]
        .filter(Boolean)
        .some(v => v!.toLowerCase().includes(q)),
    );
  }, [items, query]);

  return (
    <>
      <StatsCards items={items} />

      <div className="px-5 mt-4">
        <label className="relative block">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-500"/>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nombre, SKU, marca, código…"
            className="input pl-11"
          />
        </label>
        <p className="text-[11px] text-ink-500 mt-1">
          Tip: usá el botón “Escanear” para encontrar productos por código.
        </p>
      </div>

      <section className="px-5 mt-4 space-y-3">
        {loading && items.length === 0 ? (
          <SkeletonList/>
        ) : filtered.length === 0 ? (
          <p className="text-center text-ink-500 py-10 text-sm">
            No hay productos {query ? "que coincidan" : "registrados aún"}.
          </p>
        ) : filtered.map((item) => (
          <ProductCard
            key={`${item.product_id}-${item.branch_id}`}
            item={item}
            onSumar={(p)  => setModal({ type: "suma",   product: p })}
            onRestar={(p) => setModal({ type: "resta",  product: p })}
            onCodigo={(p) => setModal({ type: "codigo", product: p })}
          />
        ))}
      </section>

      <StockMovementModal
        open={modal.type === "suma" || modal.type === "resta"}
        modo={(modal.type === "resta" ? "resta" : "suma") as "suma" | "resta"}
        product={modal.product}
        branchId={branchId ?? ""}
        branchNombre={branchNombre}
        onClose={() => setModal({ type: null, product: null })}
        onDone={reload}
      />

      <AssignCodeModal
        open={modal.type === "codigo"}
        product={modal.product}
        onClose={() => setModal({ type: null, product: null })}
        onDone={reload}
      />
    </>
  );
}

function SkeletonList() {
  return (
    <>
      {[0,1,2].map(i => (
        <div key={i} className="card p-4 animate-pulse">
          <div className="h-4 w-2/3 bg-paper-200 rounded"/>
          <div className="h-3 w-1/3 bg-paper-200 rounded mt-2"/>
          <div className="grid grid-cols-3 gap-2 mt-4">
            <div className="h-12 bg-paper-200 rounded-xl"/>
            <div className="h-12 bg-paper-200 rounded-xl"/>
            <div className="h-12 bg-paper-200 rounded-xl"/>
          </div>
        </div>
      ))}
    </>
  );
}
