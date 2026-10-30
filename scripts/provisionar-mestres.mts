/**
 * Cadastra a organização e os administradores mestres (sem PIN).
 * No primeiro acesso cada pessoa toca no próprio nome e cria o PIN.
 * Idempotente: quem já existe é ignorado.
 *
 * Uso (na pasta do projeto, com o .env.local preenchido):
 *   node --env-file=.env.local scripts/provisionar-mestres.mts
 */
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { internalAuthPassword } from "../src/lib/pin-crypto.ts";

const ORGANIZATION = "MKT Center Marketing Digital";
const MASTERS = [
  { username: "edigar", fullName: "Edigar" },
  { username: "roberto", fullName: "Roberto" },
  { username: "aurelio", fullName: "Aurélio" },
];

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function must<T>(label: string, p: PromiseLike<{ data: T; error: { message: string } | null }>) {
  const { data, error } = await p;
  if (error) throw new Error(`${label}: ${error.message}`);
  return data;
}

let organizationId =
  (await must("ler organização", admin.from("organizations").select("id").limit(1)))[0]?.id ?? null;

for (const master of MASTERS) {
  const existing = await must(
    "ler perfil",
    admin.from("profiles").select("id").eq("username", master.username).maybeSingle()
  );
  if (existing) {
    console.log(`- ${master.fullName}: já cadastrado`);
    continue;
  }

  const userId = randomUUID();
  await must(
    `criar conta ${master.username}`,
    admin.auth.admin.createUser({
      id: userId,
      email: `${master.username}@usuarios.mkt-center-vault.app`,
      password: internalAuthPassword(userId),
      email_confirm: true,
    })
  );

  if (!organizationId) {
    organizationId = await must(
      "instalar organização",
      admin.rpc("bootstrap_organization", {
        p_org_name: ORGANIZATION,
        p_user_id: userId,
        p_full_name: master.fullName,
        p_email: null,
      })
    );
    await must("gravar usuário", admin.from("profiles").update({ username: master.username }).eq("id", userId));
  } else {
    await must(
      "criar perfil",
      admin.from("profiles").insert({ id: userId, full_name: master.fullName, username: master.username })
    );
    await must(
      "criar filiação",
      admin.from("organization_members").insert({ organization_id: organizationId, user_id: userId, role: "master" })
    );
  }

  await must("criar registro de PIN", admin.from("auth_pins").insert({ user_id: userId }));
  console.log(`- ${master.fullName}: cadastrado como administrador mestre`);
}
