import type { Metadata } from "next";
import Link from "next/link";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { ModulePending } from "@/components/layout/module-pending";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { requireMaster } from "@/server/session";
import { MemberRow, type MemberView } from "./member-row";

export const metadata: Metadata = { title: "Usuários" };

export default async function UsersPage() {
  if (!isSupabaseConfigured()) {
    return <ModulePending href="/usuarios" summary="Administradores mestres e visualizadores." />;
  }
  const session = await requireMaster();
  const supabase = await createClient();

  const { data: members } = await supabase
    .from("organization_members")
    .select("id, user_id, role, status, created_at")
    .order("role")
    .order("created_at");

  const ids = (members ?? []).map((m) => m.user_id);
  const { data: profiles } = ids.length
    ? await supabase.from("profiles").select("id, full_name, email, last_sign_in_at").in("id", ids)
    : { data: [] };
  const byId = new Map((profiles ?? []).map((p) => [p.id, p]));

  const rows: MemberView[] = (members ?? []).map((m) => {
    const p = byId.get(m.user_id);
    return {
      id: m.id,
      role: m.role,
      status: m.status,
      fullName: p?.full_name ?? "—",
      email: p?.email ?? "—",
      lastSignInAt: p?.last_sign_in_at ?? null,
      isSelf: m.user_id === session.userId,
    };
  });
  const activeMasters = rows.filter((r) => r.role === "master" && r.status === "active").length;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Usuários"
        description={`${activeMasters} de 3 administradores mestres ativos · ${rows.length - activeMasters} outro(s) acesso(s)`}
        action={
          <Button asChild className="h-10">
            <Link href="/convites">
              <UserPlus /> Convidar
            </Link>
          </Button>
        }
      />
      <ul className="flex flex-col gap-2">
        {rows.map((row) => (
          <MemberRow key={row.id} member={row} />
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        O link de redefinição troca apenas a <strong>senha de login</strong>. Nenhum
        administrador consegue ver ou redefinir a senha do cofre de outra pessoa.
      </p>
    </div>
  );
}
