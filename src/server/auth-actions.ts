"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { appUrl } from "@/lib/env";
import { hashToken, safeEqual } from "@/lib/tokens";
import {
  acceptInvitationSchema,
  emailSchema,
  fieldErrors,
  loginSchema,
  resetPasswordSchema,
  setupSchema,
  type FormState,
} from "@/lib/validation/auth";
import { audit } from "@/server/audit";

const GENERIC_LOGIN_ERROR = "E-mail ou senha incorretos.";

/** Só aceita caminhos internos como destino pós-login (evita open redirect). */
function safeNext(next: FormDataEntryValue | null) {
  const value = typeof next === "string" ? next : "";
  return value.startsWith("/") && !value.startsWith("//") ? value : "/dashboard";
}

export async function signIn(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return fieldErrors(parsed.error);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error || !data.user) {
    await audit({ action: "auth.login_failed", metadata: { email: parsed.data.email } });
    return { ok: false, message: GENERIC_LOGIN_ERROR };
  }

  // Precisa ter filiação ativa; caso contrário a sessão é encerrada.
  const { data: member } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", data.user.id)
    .eq("status", "active")
    .maybeSingle();

  if (!member) {
    await supabase.auth.signOut();
    await audit({ action: "auth.login_failed", actorId: data.user.id, metadata: { reason: "inactive" } });
    return { ok: false, message: "Acesso desativado. Fale com um administrador mestre." };
  }

  await createAdminClient()
    .from("profiles")
    .update({ last_sign_in_at: new Date().toISOString() })
    .eq("id", data.user.id);
  await audit({ action: "auth.login", actorId: data.user.id, organizationId: member.organization_id });

  redirect(safeNext(formData.get("next")));
}

export async function signOut() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims?.sub) await audit({ action: "auth.logout", actorId: data.claims.sub });
  await supabase.auth.signOut();
  redirect("/login");
}

/**
 * Pede o e-mail de redefinição. Resposta sempre igual (não revela se o e-mail existe).
 * No plano grátis o e-mail padrão do Supabase é limitado; por isso um mestre
 * também pode gerar o link manualmente na tela Usuários.
 */
export async function requestPasswordReset(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) return { ok: false, fieldErrors: { email: ["Informe um e-mail válido"] } };

  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${appUrl()}/auth/confirmar?next=/redefinir-senha`,
  });
  await audit({ action: "auth.password_reset_requested", metadata: { email: parsed.data } });

  return {
    ok: true,
    message:
      "Se este e-mail estiver cadastrado, enviaremos um link. Se não chegar, peça a um administrador mestre um link de redefinição.",
  };
}

export async function updatePassword(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = resetPasswordSchema.safeParse({
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) return fieldErrors(parsed.error);

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return { ok: false, message: "Link expirado. Solicite um novo." };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { ok: false, message: "Não foi possível alterar a senha. Tente outra senha." };

  await audit({ action: "auth.password_changed", actorId: claims.claims.sub });
  redirect("/dashboard");
}

/**
 * Primeiro acesso: cria a organização e o 1º administrador mestre.
 * Exige o VAULT_SETUP_TOKEN (só no servidor) e só funciona enquanto não houver organização.
 */
export async function setupFirstMaster(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = setupSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);

  const expected = process.env.VAULT_SETUP_TOKEN;
  if (!expected || !safeEqual(parsed.data.setupToken, expected)) {
    return { ok: false, fieldErrors: { setupToken: ["Token de instalação incorreto"] } };
  }

  const admin = createAdminClient();
  const { count } = await admin.from("organizations").select("id", { count: "exact", head: true });
  if ((count ?? 0) > 0) return { ok: false, message: "O sistema já foi instalado." };

  const { data: created, error: userError } = await admin.auth.admin.createUser({
    email: parsed.data.email,
    password: parsed.data.password,
    email_confirm: true,
  });
  if (userError || !created.user) {
    return { ok: false, message: "Não foi possível criar o usuário. Verifique o e-mail e a senha." };
  }

  const { data: orgId, error } = await admin.rpc("bootstrap_organization", {
    p_org_name: parsed.data.organizationName,
    p_user_id: created.user.id,
    p_full_name: parsed.data.fullName,
    p_email: parsed.data.email,
  });
  if (error) {
    await admin.auth.admin.deleteUser(created.user.id);
    return { ok: false, message: "A instalação falhou e foi desfeita. Tente novamente." };
  }

  await audit({
    action: "setup.first_master",
    actorId: created.user.id,
    organizationId: orgId as string,
  });

  const supabase = await createClient();
  await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
  redirect("/dashboard");
}

/** Aceite de convite: cria a conta com a senha escolhida e aplica papel/escopos. */
export async function acceptInvitation(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = acceptInvitationSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);

  const admin = createAdminClient();
  const tokenHash = hashToken(parsed.data.token);
  const { data: invitation } = await admin
    .from("invitations")
    .select("id, email, organization_id, expires_at, accepted_at, revoked_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (
    !invitation ||
    invitation.accepted_at ||
    invitation.revoked_at ||
    new Date(invitation.expires_at) < new Date()
  ) {
    return { ok: false, message: "Convite inválido ou expirado. Peça um novo convite." };
  }

  const { data: created, error: userError } = await admin.auth.admin.createUser({
    email: invitation.email,
    password: parsed.data.password,
    email_confirm: true,
  });
  if (userError || !created.user) {
    return {
      ok: false,
      message: "Não foi possível criar a conta. Este e-mail pode já ter acesso — tente entrar.",
    };
  }

  const { error } = await admin.rpc("accept_invitation", {
    p_token_hash: tokenHash,
    p_user_id: created.user.id,
    p_full_name: parsed.data.fullName,
  });
  if (error) {
    await admin.auth.admin.deleteUser(created.user.id);
    return { ok: false, message: "Convite inválido ou expirado. Peça um novo convite." };
  }

  await audit({
    action: "invitation.accepted",
    actorId: created.user.id,
    organizationId: invitation.organization_id,
    entityType: "invitation",
    entityId: invitation.id,
  });

  const supabase = await createClient();
  await supabase.auth.signInWithPassword({ email: invitation.email, password: parsed.data.password });
  redirect("/dashboard");
}
