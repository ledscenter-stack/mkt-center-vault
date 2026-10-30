"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { appUrl } from "@/lib/env";
import { hashToken, newToken } from "@/lib/tokens";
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
    email: formData.get("email"),
    role: formData.get("role"),
    clientIds: formData.getAll("clientIds"),
    projectIds: formData.getAll("projectIds"),
    expiresInDays: formData.get("expiresInDays") ?? undefined,
  });
  if (!parsed.success) return fieldErrors(parsed.error);
  const input = parsed.data;

  if (input.role === "viewer" && input.clientIds.length + input.projectIds.length === 0) {
    return { ok: false, message: "Escolha ao menos um cliente ou projeto para o visualizador." };
  }

  const supabase = await createClient();

  if (input.role === "master") {
    const { count } = await supabase
      .from("organization_members")
      .select("id", { count: "exact", head: true })
      .eq("role", "master")
      .eq("status", "active");
    if ((count ?? 0) >= 3) {
      return { ok: false, message: "Já existem 3 administradores mestres ativos." };
    }
  }

  const token = newToken();
  const expiresAt = new Date(Date.now() + input.expiresInDays * 86_400_000);
  const { data, error } = await supabase
    .from("invitations")
    .insert({
      organization_id: session.organizationId,
      email: input.email,
      role: input.role,
      client_ids: input.role === "viewer" ? input.clientIds : [],
      project_ids: input.role === "viewer" ? input.projectIds : [],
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
    metadata: { email: input.email, role: input.role },
  });
  revalidatePath("/convites");

  return {
    ok: true,
    message: "Convite criado. Envie o link abaixo para a pessoa — ele só aparece agora.",
    data: { link: `${appUrl()}/convite/${token}`, email: input.email },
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
    await createAdminClient().auth.admin.signOut(member.user_id, "global").catch(() => {});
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
 * Gera um link de redefinição da SENHA DE LOGIN de outro usuário.
 * Não dá acesso ao cofre: a senha do cofre e as chaves continuam só com a pessoa.
 */
export async function createRecoveryLink(memberId: string): Promise<FormState> {
  const session = await requireMaster();
  const id = z.uuid().parse(memberId);
  const supabase = await createClient();

  const { data: member } = await supabase
    .from("organization_members")
    .select("user_id")
    .eq("id", id)
    .maybeSingle();
  const { data: profile } = member
    ? await supabase.from("profiles").select("email").eq("id", member.user_id).maybeSingle()
    : { data: null };
  const email = profile?.email;
  if (!member || !email) return { ok: false, message: "Membro não encontrado." };

  const { data, error } = await createAdminClient().auth.admin.generateLink({
    type: "recovery",
    email,
  });
  if (error || !data.properties?.hashed_token) {
    return { ok: false, message: "Não foi possível gerar o link." };
  }

  await audit({
    action: "auth.recovery_link_created",
    actorId: session.userId,
    organizationId: session.organizationId,
    entityType: "member",
    entityId: id,
  });

  const link = `${appUrl()}/auth/confirmar?token_hash=${data.properties.hashed_token}&type=recovery&next=/redefinir-senha`;
  return { ok: true, data: { link, email } };
}
