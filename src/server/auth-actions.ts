"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hashToken } from "@/lib/tokens";
import { hashSecret, internalAuthPassword } from "@/lib/pin-crypto";
import { checkPin, loadPinAccount } from "@/server/pin-auth";
import {
  acceptInvitationSchema,
  fieldErrors,
  firstPinSchema,
  loginPinSchema,
  type FormState,
} from "@/lib/validation/auth";
import { audit } from "@/server/audit";

/** Abre a sessão do Supabase com a senha interna (o PIN nunca vai ao Supabase). */
async function openSession(userId: string) {
  const admin = createAdminClient();
  const { data } = await admin.auth.admin.getUserById(userId);
  if (!data.user?.email) throw new Error("conta sem e-mail interno");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: data.user.email,
    password: internalAuthPassword(userId),
  });
  if (error) throw new Error("falha ao abrir sessão");
  await admin.from("profiles").update({ last_sign_in_at: new Date().toISOString() }).eq("id", userId);
}

const GENERIC = "Usuário ou PIN incorretos.";

export async function loginWithPin(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginPinSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);

  const account = await loadPinAccount({ username: parsed.data.username });
  if (!account) return { ok: false, message: GENERIC };

  const result = await checkPin(account, parsed.data.pin, "wrong_pin", GENERIC);
  if (!result.ok) return result;

  await openSession(account.profile.id);
  await audit({ action: "auth.login", actorId: account.profile.id, organizationId: account.organizationId });
  redirect("/dashboard");
}

/**
 * Primeiro acesso (decisão da MKT): a pessoa só cria o PIN e já entra.
 * Vale apenas enquanto o usuário ainda não tem PIN; a gravação é condicional
 * (pin_hash nulo), então dois acessos simultâneos não sobrescrevem um ao outro.
 */
export async function createFirstPin(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = firstPinSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);

  const account = await loadPinAccount({ username: parsed.data.username });
  if (!account) return { ok: false, message: "Usuário não encontrado." };
  if (account.pin.pin_hash) return { ok: false, message: "Este usuário já tem PIN. Use a tela de PIN." };

  const { data: updated } = await createAdminClient()
    .from("auth_pins")
    .update({
      pin_hash: hashSecret(parsed.data.pin, "pin"),
      pin_set_at: new Date().toISOString(),
      activation_hash: null,
      activation_expires_at: null,
      failed_attempts: 0,
      lock_count: 0,
      locked_until: null,
    })
    .eq("user_id", account.profile.id)
    .is("pin_hash", null)
    .select("user_id");
  if (!updated?.length) return { ok: false, message: "Este usuário já tem PIN. Use a tela de PIN." };

  await audit({ action: "auth.pin_created", actorId: account.profile.id, organizationId: account.organizationId });
  await openSession(account.profile.id);
  redirect("/dashboard");
}

export async function signOut() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims?.sub) await audit({ action: "auth.logout", actorId: data.claims.sub });
  await supabase.auth.signOut();
  redirect("/login");
}

/** Aceite de convite: a pessoa cria o PIN; a posse do link de uso único autoriza. */
export async function acceptInvitation(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = acceptInvitationSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { token, pin } = parsed.data;

  const admin = createAdminClient();
  const tokenHash = hashToken(token);
  const { data: invitation } = await admin
    .from("invitations")
    .select("id, organization_id, full_name, username, expires_at, accepted_at, revoked_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (
    !invitation?.username ||
    invitation.accepted_at ||
    invitation.revoked_at ||
    new Date(invitation.expires_at) < new Date()
  ) {
    return { ok: false, message: "Convite inválido ou expirado. Peça um novo convite." };
  }

  const { data: taken } = await admin
    .from("profiles")
    .select("id")
    .eq("username", invitation.username)
    .maybeSingle();
  if (taken) return { ok: false, message: "Este nome de usuário já existe. Peça um novo convite." };

  const userId = crypto.randomUUID();
  const { data: created, error: userError } = await admin.auth.admin.createUser({
    id: userId,
    email: internalEmail(invitation.username),
    password: internalAuthPassword(userId),
    email_confirm: true,
  });
  if (userError || !created.user) {
    return { ok: false, message: "Não foi possível criar o acesso. Tente novamente." };
  }

  const { error } = await admin.rpc("accept_invitation", {
    p_token_hash: tokenHash,
    p_user_id: userId,
    p_full_name: invitation.full_name ?? invitation.username,
    p_username: invitation.username,
  });
  if (error) {
    await admin.auth.admin.deleteUser(userId);
    return { ok: false, message: "Convite inválido ou expirado. Peça um novo convite." };
  }

  await admin.from("auth_pins").insert({
    user_id: userId,
    pin_hash: hashSecret(pin, "pin"),
    pin_set_at: new Date().toISOString(),
  });

  await audit({
    action: "invitation.accepted",
    actorId: userId,
    organizationId: invitation.organization_id,
    entityType: "invitation",
    entityId: invitation.id,
  });
  await openSession(userId);
  redirect("/dashboard");
}

/** E-mail interno da conta (nunca recebe mensagens; o login é por PIN). */
const internalEmail = (username: string) => `${username}@usuarios.mkt-center-vault.app`;
