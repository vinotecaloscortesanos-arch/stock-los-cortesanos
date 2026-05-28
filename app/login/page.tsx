"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { toast } from "sonner";
import { Wine } from "lucide-react";

export default function LoginPage() {
  const router  = useRouter();
  const sb      = getSupabaseBrowser();
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading]   = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { error } = await sb.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) { toast.error(error.message); return; }
    router.replace("/dashboard");
  }

  return (
    <main className="min-h-screen grid place-items-center px-6 bg-paper-50">
      <div className="w-full max-w-sm rise">
        <div className="flex items-center gap-3 mb-10">
          <div className="w-12 h-12 rounded-2xl bg-ink-900 grid place-items-center">
            <Wine className="text-paper-50" size={22} />
          </div>
          <div>
            <p className="font-display text-2xl leading-none">Los Cortesanos</p>
            <p className="text-sm text-ink-500">Gestión de stock</p>
          </div>
        </div>

        <form onSubmit={onSubmit} className="card p-6 space-y-4">
          <div>
            <label className="text-sm font-medium text-ink-700">Email</label>
            <input
              className="input mt-1"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <label className="text-sm font-medium text-ink-700">Contraseña</label>
            <input
              className="input mt-1"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button disabled={loading} className="btn-primary w-full mt-2" type="submit">
            {loading ? "Ingresando…" : "Ingresar"}
          </button>
        </form>

        <p className="text-center text-xs text-ink-500 mt-6">
          Acceso sólo para personal autorizado.
        </p>
      </div>
    </main>
  );
}
