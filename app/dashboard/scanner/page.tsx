"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import BarcodeScanner from "@/components/BarcodeScanner";
import StockMovementModal from "@/components/StockMovementModal";
import ProductCard from "@/components/ProductCard";
import AssignCodeModal from "@/components/AssignCodeModal";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { useUIStore } from "@/lib/store";
import { useBranches } from "@/hooks/useBranches";
import type { ProductWithStock } from "@/types/db";
import { toast } from "sonner";
import { ScanLine } from "lucide-react";

export default function ScannerPage() {
  const router = useRouter();
  const sb = getSupabaseBrowser();
  const branches = useBranches();
  const { branchId } = useUIStore();
  const [code, setCode] = useState<string | null>(null);
  const [product, setProduct] = useState<ProductWithStock | null>(null);
  const [loading, setLoading] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [modal, setModal] = useState<{type: "suma" | "resta" | "codigo" | null}>({ type: null });

  const branchNombre = branches.find(b => b.id === branchId)?.nombre ?? "—";

  async function onDetected(value: string) {
    setCode(value);
    setLoading(true);
    setNotFound(false);
    setProduct(null);
    // Buscar por código de barra o QR en la vista ya filtrada por la sucursal actual.
    const { data, error } = await sb
      .from("products_with_stock")
      .select("*")
      .or(`codigo_barra.eq.${value},codigo_qr.eq.${value}`)
      .eq("branch_id", branchId)
      .limit(1)
      .maybeSingle();
    setLoading(false);
    if (error) { toast.error(error.message); return; }
    if (!data) { setNotFound(true); return; }
    setProduct(data as ProductWithStock);
  }

  function reset() {
    setCode(null);
    setProduct(null);
    setNotFound(false);
  }

  return (
    <div className="px-5 pt-4">
      <h1 className="font-display text-2xl">Escanear producto</h1>
      <p className="text-sm text-ink-500">Apuntá la cámara al código de barra o QR.</p>

      {!code && (
        <div className="mt-4">
          <BarcodeScanner onDetected={onDetected}/>
        </div>
      )}

      {loading && (
        <p className="text-center mt-6 text-ink-500">Buscando producto…</p>
      )}

      {notFound && (
        <div className="card p-5 mt-4 text-center">
          <ScanLine size={28} className="mx-auto mb-2 text-ink-500"/>
          <p className="font-display text-lg">Código no encontrado</p>
          <p className="text-sm text-ink-500 mt-1 break-all">{code}</p>
          <div className="mt-4 grid gap-2">
            <button className="btn-primary"
              onClick={() => router.push(`/dashboard/producto/nuevo?codigo=${encodeURIComponent(code!)}`)}>
              Crear producto con este código
            </button>
            <button className="btn-secondary" onClick={reset}>Escanear de nuevo</button>
          </div>
        </div>
      )}

      {product && (
        <div className="mt-4 space-y-3">
          <ProductCard
            item={product}
            onSumar={() => setModal({ type: "suma"   })}
            onRestar={() => setModal({ type: "resta" })}
            onCodigo={() => setModal({ type: "codigo"})}
          />
          <button className="btn-secondary w-full" onClick={reset}>
            Escanear otro
          </button>
        </div>
      )}

      <StockMovementModal
        open={modal.type === "suma" || modal.type === "resta"}
        modo={modal.type === "resta" ? "resta" : "suma"}
        product={product}
        branchId={branchId ?? ""}
        branchNombre={branchNombre}
        onClose={() => setModal({ type: null })}
        onDone={() => onDetected(code!)}
      />
      <AssignCodeModal
        open={modal.type === "codigo"}
        product={product}
        onClose={() => setModal({ type: null })}
        onDone={() => onDetected(code!)}
      />
    </div>
  );
}
