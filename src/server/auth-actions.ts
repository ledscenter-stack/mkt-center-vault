"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { appUrl } from "@/lib/env";
import { hashToken } from "@/lib/tokens";
import { hashSecret, internalAuthPassword, isLocked, verifySecret } from "@/lib/pin-crypto";
import { checkPin, loadPinAccount, lockMessage, registerPinFailure } from "@/server/pin-auth";
import {
  acceptInvitationSchema,
  activationSchema,
  fieldErrors,
  forgotPinSchema,
  loginPinSchema,
  newPinSchema,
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

/** Primeiro acesso: código de ativação de uso único + criação do PIN (+ e-mail opcional). */
export async function activateAccount(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = activationSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { username, code, pin, email } = parsed.data;

  const account = await loadPinAccount({ username });
  if (!account || !account.pin.activation_hash) {
    return { ok: false, message: "Código de ativação inválido ou já usado." };
  }
  const lockedUntil = account.pin.locked_until ? new Date(account.pin.locked_until) : null;
  if (isLocked(lockedUntil)) return { ok: false, message: lockMessage(lockedUntil!) };

  const expired =
    !account.pin.activation_expires_at || new Date(account.pin.activation_expires_at) < new Date();
  if (expired || !verifySecret(code, account.pin.activation_hash, "activation")) {
    const until = await registerPinFailure(account, "wrong_activation");
    return {
      ok: false,
      message: until ? lockMessage(until) : expired ? "Código de ativação expirado. Peça um novo." : "Código de ativação inválido.",
    };
  }

  if (email) {
    const result = await setRecoveryEmail(account.profile.id, email);
    if (!result.ok) return result;
  }

  await createAdminClient()
    .from("auth_pins")
    .update({
      pin_hash: hashSecret(pin, "pin"),
      pin_set_at: new Date().toISOString(),
      activation_hash: null,
      activation_expires_at: null,
      failed_attempts: 0,
      lock_count: 0,
      locked_until: null,
    })
    .eq("user_id", account.profile.id);

  await audit({ action: "auth.pin_created", actorId: account.profile.id, organizationId: account.organizationId });
  await openSession(account.profile.id);
  redirect("/dashboard");
}

/**
 * Esqueci o PIN: só envia o link se o e-mail informado for o de recuperação
 * cadastrado para aquele usuário. A resposta é sempre a mesma.
 */
export async function requestPinReset(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = forgotPinSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);

  const account = await loadPinAccount({ username: parsed.data.username });
  if (account?.profile.email && account.profile.email === parsed.data.email) {
    const supabase = await createClient();
    await supabase.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: `${appUrl()}/auth/confirmar?next=/redefinir-pin`,
    });
    await audit({
      action: "auth.password_reset_requested",
      actorId: account.profile.id,
      organizationId: account.organizationId,
    });
  }

  return {
    ok: true,
    message:
      "Se este for o e-mail de recuperação cadastrado, você vai receber um link para criar um novo PIN. Se não chegar, peça a um administrador um novo código de ativação.",
  };
}

/** Define um novo PIN para quem chegou pelo link de recuperação (sessão ativa). */
export async function resetPin(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = newPinSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return { ok: false, message: "Link expirado. Solicite um novo." };

  await createAdminClient()
    .from("auth_pins")
    .update({
      pin_hash: hashSecret(parsed.data.pin, "pin"),
      pin_set_at: new Date().toISOString(),
      failed_attempts: 0,
      lock_count: 0,
      locked_until: null,
    })
    .eq("user_id", userId);

  await audit({ action: "auth.pin_changed", actorId: userId });
  redirect("/dashboard");
}

export async function signOut() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims?.sub) await audit({ action: "auth.logout", actorId: data.claims.sub });
  await supabase.auth.signOut();
  redirect("/login");
}

/** Grava o e-mail de recuperação no perfil e como e-mail da conta interna. */
async function setRecoveryEmail(userId: string, email: string): Promise<FormState> {
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(userId, { email, email_confirm: true });
  if (error) {
    return { ok: false, fieldErrors: { email: ["Este e-mail já está em uso por outro usuário."] } };
  }
  await admin.from("profiles").update({ email }).eq("id", userId);
  return { ok: true };
}

/** Aceite de convite: define nome de usuário e PIN; a posse do link autoriza. */
export async function acceptInvitation(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = acceptInvitationSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { token, pin, email } = parsed.data;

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
    email: email ?? internalEmail(invitation.username),
    password: internalAuthPassword(userId),
    email_confirm: true,
  });
  if (userError || !created.user) {
    return { ok: false, message: "Não foi possível criar o acesso. Verifique o e-mail informado." };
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

  await admin.from("profiles").update({ email: email ?? null }).eq("id", userId);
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

/** E-mail interno da conta quando a pessoa não cadastrou e-mail de recuperação. */
const internalEmail = (username: string) => `${username}@usuarios.mkt-center-vault.app`;
