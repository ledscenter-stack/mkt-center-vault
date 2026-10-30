import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { ModulePending } from "@/components/layout/module-pending";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { requireMaster } from "@/server/session";
import { InviteForm } from "./invite-form";
import { InvitationList, type InvitationView } from "./invitation-list";

export const metadata: Metadata = { title: "Convites" };

export default async function InvitationsPage() {
  if (!isSupabaseConfigured()) {
    return <ModulePending href="/convites" summary="Convites por link para mestres e visualizadores." />;
  }
  await requireMaster();
  const supabase = await createClient();

  const [{ data: clients }, { data: projects }, { data: invitations }] = await Promise.all([
    supabase.from("clients").select("id, name").eq("status", "active").order("name"),
    supabase.from("projects").select("id, name, client_id").order("name"),
    supabase
      .from("invitations")
      .select("id, full_name, username, email, role, expires_at, accepted_at, revoked_at, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Convites"
        description="Gere um link de uso único para um visualizador e envie por WhatsApp."
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <InviteForm clients={clients ?? []} projects={projects ?? []} />
        <InvitationList items={(invitations ?? []) as InvitationView[]} />
      </div>
    </div>
  );
}
