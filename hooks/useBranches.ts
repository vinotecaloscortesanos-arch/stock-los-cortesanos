"use client";

import { useEffect, useState } from "react";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import type { Branch } from "@/types/db";

export function useBranches() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const sb = getSupabaseBrowser();

  useEffect(() => {
    (async () => {
      const { data } = await sb.from("branches").select("*")
        .eq("activo", true).order("nombre");
      if (data) setBranches(data as Branch[]);
    })();
  }, [sb]);

  return branches;
}
