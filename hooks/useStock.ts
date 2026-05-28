"use client";

import { useEffect, useState, useCallback } from "react";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import type { ProductWithStock } from "@/types/db";

export function useStock(branchId: string | null) {
  const [items, setItems] = useState<ProductWithStock[]>([]);
  const [loading, setLoading] = useState(true);
  const sb = getSupabaseBrowser();

  const reload = useCallback(async () => {
    if (!branchId) return;
    setLoading(true);
    const { data, error } = await sb
      .from("products_with_stock")
      .select("*")
      .eq("branch_id", branchId)
      .order("nombre", { ascending: true });
    setLoading(false);
    if (!error && data) setItems(data as ProductWithStock[]);
  }, [branchId, sb]);

  useEffect(() => { reload(); }, [reload]);

  // Suscripción realtime: cuando cambia stock, products o llega un movimiento, recargo.
  useEffect(() => {
    if (!branchId) return;
    const ch = sb
      .channel(`stock-${branchId}`)
      .on("postgres_changes",
        { event: "*", schema: "public", table: "stock", filter: `branch_id=eq.${branchId}` },
        () => reload())
      .on("postgres_changes",
        { event: "*", schema: "public", table: "products" },
        () => reload())
      .subscribe();
    return () => { sb.removeChannel(ch); };
  }, [branchId, reload, sb]);

  return { items, loading, reload };
}
