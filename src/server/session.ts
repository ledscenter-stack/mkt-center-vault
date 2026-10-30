import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Role } from "@/config/navigation";

export type Session = {
  userId: string;
  /** Id da sessão de login (claim session_id): amarra o desbloqueio do cofre a ela. */
  sessionId: string;
  email: string;
  username: string | null;
  fullName: string;
  role: Role;
  organizationId: string;
  organizationName: string;
};

/**
 * Sessão autenticada e autorizada da requisição (memoizada por requisição).
 * Usa getClaims (assinatura verificada) — nunca getSession no servidor.
 * Usuário sem filiação ativa é desconectado.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  const sessionId = data?.claims?.session_id as string | undefined;
  if (!userId || !sessionId) return null;

  const { data: member } = await supabase
    .from("organization_members")
    .select("role, status, organization_id, organizations(name)")
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, email, status, username")
    .eq("id", userId)
    .maybeSingle();

  if (!member || !profile || profile.status !== "active") return null;

  return {
    userId,
    sessionId,
    email: profile.email ?? "",
    username: profile.username ?? null,
    fullName: profile.full_name,
    role: member.role,
    organizationId: member.organization_id,
    organizationName: (member.organizations as unknown as { name: string } | null)?.name ?? "",
  };
});

export async function requireSession() {
  const session = await getSession();
  if (!session) redirect("/auth/sair?motivo=sem-acesso");
  return session;
}

export async function requireMaster() {
  const session = await requireSession();
  if (session.role !== "master") redirect("/dashboard");
  return session;
}
