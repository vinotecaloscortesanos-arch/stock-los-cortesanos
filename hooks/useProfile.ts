"use client";

import { useEffect, useState } from "react";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import type { Profile } from "@/types/db";

export function useProfile() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const sb = getSupabaseBrowser();

  useEffect(() => {
    (async () => {
      const { data: { user } } = await sb.auth.getUser();
      if (!user) { setLoading(false); return; }
      const { data } = await sb.from("profiles").select("*").eq("id", user.id).single();
      setProfile(data as Profile | null);
      setLoading(false);
    })();
  }, [sb]);

  return { profile, loading };
}
