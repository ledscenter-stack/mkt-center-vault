import type { Metadata } from "next";
import { cookies } from "next/headers";
import { isSupabaseConfigured } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { LAST_USER_COOKIE } from "@/lib/last-user";
import { LoginFlow, type LoginUser } from "./login-flow";

export const metadata: Metadata = { title: "Entrar" };

const notices: Record<string, string> = {
  "sem-acesso": "Seu acesso está desativado ou não foi encontrado.",
  "link-invalido": "Link inválido ou expirado. Solicite um novo.",
};

/** Usuários ativos (só nome e usuário), mestres primeiro. */
async function loadUsers(): Promise<LoginUser[]> {
  if (!isSupabaseConfigured() || !process.env.SUPABASE_SECRET_KEY) return [];
  const admin = createAdminClient();
  const { data: members, error: membersError } = await admin
    .from("organization_members")
    .select("user_id, role")
    .eq("status", "active");
  if (membersError) console.error("[login] falha ao listar organization_members:", membersError);
  const ids = (members ?? []).map((m) => m.user_id);
  if (ids.length === 0) return [];

  const [{ data: profiles, error: profilesError }, { data: pins, error: pinsError }] = await Promise.all([
    admin.from("profiles").select("id, full_name, username").in("id", ids).eq("status", "active"),
    admin.from("auth_pins").select("user_id, pin_hash").in("user_id", ids),
  ]);
  if (profilesError) console.error("[login] falha ao listar profiles:", profilesError);
  if (pinsError) console.error("[login] falha ao listar auth_pins:", pinsError);
  const role = new Map((members ?? []).map((m) => [m.user_id, m.role]));
  const hasPin = new Map((pins ?? []).map((p) => [p.user_id, Boolean(p.pin_hash)]));

  return (profiles ?? [])
    .filter((p) => p.username)
    .map((p) => ({
      username: p.username as string,
      fullName: p.full_name,
      isMaster: role.get(p.id) === "master",
      hasPin: hasPin.get(p.id) ?? false,
    }))
    .sort((a, b) => Number(b.isMaster) - Number(a.isMaster) || a.fullName.localeCompare(b.fullName, "pt-BR"));
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const erro = typeof params.erro === "string" ? params.erro : undefined;
  const users = await loadUsers();
  const lastUsername = (await cookies()).get(LAST_USER_COOKIE)?.value;

  return (
    <LoginFlow users={users} notice={erro ? notices[erro] : undefined} lastUsername={lastUsername} />
  );
}
