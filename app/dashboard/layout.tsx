import { redirect } from "next/navigation";
import { getSupabaseServer } from "@/lib/supabase/server";
import DashboardShell from "@/components/DashboardShell";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = getSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  const { data: branches } = await supabase.from("branches").select("*").eq("activo", true).order("nombre");

  return (
    <DashboardShell profile={profile} branches={branches ?? []}>
      {children}
    </DashboardShell>
  );
}
