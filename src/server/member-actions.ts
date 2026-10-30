"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { appUrl } from "@/lib/env";
import { hashToken, newToken } from "@/lib/tokens";
import { hashSecret, newActivationCode } from "@/lib/pin-crypto";
import { fieldErrors, invitationSchema, type FormState } from "@/lib/validation/auth";
import { requireMaster } from "@/server/session";
import { audit } from "@/server/audit";

/**
 * Cria um convite e devolve o link (válido por poucos dias, uso único).
 * O link é compartilhado pelo mestre (WhatsApp/e-mail) — não depende do SMTP do Supabase.
 * A gravação usa a sessão do mestre: o RLS confere que ele é mestre da organização.
 */
export async function createInvitation(_: FormState, formData: FormData): Promise<FormState> {
  const session = await requireMaster();
  const parsed = invitationSchema.safeParse({
    fullName: formData.get("fullName"),
    username: formData.get("username"),
    email: formData.get("email") ?? "",
    clientIds: formData.getAll("clientIds"),
    projectIds: formData.getAll("projectIds"),
    expiresInDays: formData.get("expiresInDays") ?? undefined,
  });
  if (!parsed.success) return fieldErrors(parsed.error);
  const input = parsed.data;

  if (input.clientIds.length + input.projectIds.length === 0) {
    return { ok: false, message: "Escolha ao menos um cliente ou projeto para o visualizador." };
  }

  const { data: taken } = await createAdminClient()
    .from("profiles")
    .select("id")
    .eq("username", input.username)
    .maybeSingle();
  if (taken) return { ok: false, fieldErrors: { username: ["Este nome de usuário já existe"] } };

  const supabase = await createClient();
  const token = newToken();
  const expiresAt = new Date(Date.now() + input.expiresInDays * 86_400_000);
  const { data, error } = await supabase
    .from("invitations")
    .insert({
      organization_id: session.organizationId,
      full_name: input.fullName,
      username: input.username,
      email: input.email ?? null,
      role: "viewer",
      client_ids: input.clientIds,
      project_ids: input.projectIds,
      token_hash: hashToken(token),
      expires_at: expiresAt.toISOString(),
      invited_by: session.userId,
    })
    .select("id")
    .single();

  if (error || !data) return { ok: false, message: "Não foi possível criar o convite." };

  await audit({
    action: "invitation.created",
    actorId: session.userId,
    organizationId: session.organizationId,
    entityType: "invitation",
    entityId: data.id,
    metadata: { username: input.username, role: "viewer" },
  });
  revalidatePath("/convites");

  return {
    ok: true,
    message: `Convite criado para ${input.fullName}. Envie o link abaixo — ele só aparece agora.`,
    data: { link: `${appUrl()}/convite/${token}` },
  };
}

export async function revokeInvitation(invitationId: string) {
  const session = await requireMaster();
  const id = z.uuid().parse(invitationId);
  const supabase = await createClient();
  const { error } = await supabase
    .from("invitations")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id)
    .is("accepted_at", null);
  if (!error) {
    await audit({
      action: "invitation.revoked",
      actorId: session.userId,
      organizationId: session.organizationId,
      entityType: "invitation",
      entityId: id,
    });
  }
  revalidatePath("/convites");
}

/** Ativa/desativa um membro. O banco impede desativar o último mestre. */
export async function setMemberStatus(memberId: string, status: "active" | "inactive") {
  const session = await requireMaster();
  const id = z.uuid().parse(memberId);
  const supabase = await createClient();

  const { data: member } = await supabase
    .from("organization_members")
    .select("user_id")
    .eq("id", id)
    .maybeSingle();
  if (!member) return { ok: false, message: "Membro não encontrado." };
  if (member.user_id === session.userId) {
    return { ok: false, message: "Você não pode desativar o próprio acesso." };
  }

  const { error } = await supabase.from("organization_members").update({ status }).eq("id", id);
  if (error) {
    return {
      ok: false,
      message: error.message.includes("pelo menos um")
        ? "A organização precisa de ao menos um mestre ativo."
        : "Não foi possível alterar o acesso.",
    };
  }

  if (status === "inactive") {
    // Encerra sessões abertas da pessoa desativada.
    await createAdminClient().rpc("revoke_user_sessions", { p_user_id: member.user_id });
  }

  await audit({
    action: "member.status_changed",
    actorId: session.userId,
    organizationId: session.organizationId,
    entityType: "member",
    entityId: id,
    metadata: { status },
  });
  revalidatePath("/usuarios");
  return { ok: true };
}

/**
 * Gera um novo código de ativação (uso único, 7 dias) e apaga o PIN atual.
 * Usado quando alguém esquece o PIN sem e-mail de recuperação ou fica bloqueado.
 * As sessões abertas da pessoa são encerradas.
 */
export async function resetAccess(memberId: string): Promise<FormState> {
  const session = await requireMaster();
  const id = z.uuid().parse(memberId);
  const supabase = await createClient();

  const { data: member } = await supabase
    .from("organization_members")
    .select("user_id")
    .eq("id", id)
    .maybeSingle();
  if (!member) return { ok: false, message: "Membro não encontrado." };

  const code = newActivationCode();
  const admin = createAdminClient();
  const { error } = await admin.from("auth_pins").upsert({
    user_id: member.user_id,
    pin_hash: null,
    pin_set_at: null,
    activation_hash: hashSecret(code, "activation"),
    activation_expires_at: new Date(Date.now() + 7 * 86_400_000).toISOString(),
    failed_attempts: 0,
    lock_count: 0,
    locked_until: null,
  });
  if (error) return { ok: false, message: "Não foi possível gerar o código." };
  await admin.rpc("revoke_user_sessions", { p_user_id: member.user_id });

  await audit({
    action: "auth.access_reset",
    actorId: session.userId,
    organizationId: session.organizationId,
    entityType: "member",
    entityId: id,
  });
  revalidatePath("/usuarios");
  return { ok: true, data: { code } };
}
