"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { encryptField } from "@/lib/vault-crypto";
import { fieldErrors, type FormState } from "@/lib/validation/auth";
import { clientSchema, credentialSchema } from "@/lib/validation/records";
import { requireMaster } from "@/server/session";
import { audit } from "@/server/audit";

/** Destino seguro depois de salvar: só páginas internas de projeto. */
function backTo(formData: FormData, fallback: string) {
  const v = formData.get("voltar");
  return typeof v === "string" && /^\/projetos\/[a-z0-9-]+(\?aba=[a-z]+)?$/.test(v) ? v : fallback;
}

/** Erro amigável a partir de erros do Postgres/RLS. */
function friendly(error: { code?: string; message: string }) {
  if (error.code === "23503") return "Este registro está em uso por outros cadastros e não pode ser excluído.";
  if (error.code === "42501") return "Sem permissão para esta ação.";
  if (error.code === "23514") return "Algum campo está em formato inválido.";
  return "Não foi possível salvar. Tente novamente.";
}

// ---------------------------------------------------------------------------
// Clientes
// ---------------------------------------------------------------------------

export async function saveClient(_: FormState, formData: FormData): Promise<FormState> {
  const session = await requireMaster();
  const id = formData.get("id");
  const parsed = clientSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);

  const supabase = await createClient();
  const isEdit = typeof id === "string" && id !== "";
  const { data, error } = isEdit
    ? await supabase.from("clients").update(parsed.data).eq("id", id).select("id").single()
    : await supabase
        .from("clients")
        .insert({ ...parsed.data, organization_id: session.organizationId })
        .select("id")
        .single();
  if (error || !data) return { ok: false, message: error ? friendly(error) : "Falha ao salvar." };

  await audit({
    action: isEdit ? "client.updated" : "client.created",
    actorId: session.userId,
    organizationId: session.organizationId,
    entityType: "client",
    entityId: data.id,
  });
  revalidatePath("/projetos", "layout");
  redirect(backTo(formData, "/dashboard"));
}

export async function deleteClient(clientId: string): Promise<FormState> {
  const session = await requireMaster();
  const id = z.uuid().parse(clientId);
  const supabase = await createClient();
  const { error, count } = await supabase.from("clients").delete({ count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, message: error ? friendly(error) : "Cliente não encontrado." };
  await audit({
    action: "client.deleted",
    actorId: session.userId,
    organizationId: session.organizationId,
    entityType: "client",
    entityId: id,
  });
  revalidatePath("/clientes");
  redirect("/clientes");
}

// ---------------------------------------------------------------------------
// Credenciais — segredos cifrados no servidor antes de chegar ao banco.
// ---------------------------------------------------------------------------

export async function saveCredential(_: FormState, formData: FormData): Promise<FormState> {
  const session = await requireMaster();
  const rawId = formData.get("id");
  const parsed = credentialSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { secret, recovery, notes, ...fields } = parsed.data;

  const isEdit = typeof rawId === "string" && rawId !== "";
  const credentialId = isEdit ? z.uuid().parse(rawId) : crypto.randomUUID();
  const ctx = { organizationId: session.organizationId, credentialId };

  const encrypted: Record<string, string | null> = {};
  if (secret !== "") encrypted.secret_ciphertext = encryptField(secret, { ...ctx, field: "secret" });
  if (recovery !== "") encrypted.recovery_ciphertext = encryptField(recovery, { ...ctx, field: "recovery" });
  if (notes !== "") encrypted.notes_ciphertext = encryptField(notes, { ...ctx, field: "notes" });
  // Na edição, marcar "remover" apaga o segredo daquele campo.
  for (const f of ["secret", "recovery", "notes"] as const) {
    if (isEdit && formData.get(`clear_${f}`) === "on") encrypted[`${f}_ciphertext`] = null;
  }
  const secretChanged = "secret_ciphertext" in encrypted;

  const supabase = await createClient();
  const row = {
    ...fields,
    ...encrypted,
    updated_by: session.userId,
    ...(secretChanged ? { secret_changed_at: new Date().toISOString() } : {}),
  };
  const { error } = isEdit
    ? await supabase.from("credentials").update(row).eq("id", credentialId)
    : await supabase
        .from("credentials")
        .insert({ ...row, id: credentialId, organization_id: session.organizationId, created_by: session.userId });
  if (error) return { ok: false, message: friendly(error) };

  await audit({
    action: isEdit ? "credential.updated" : "credential.created",
    actorId: session.userId,
    organizationId: session.organizationId,
    entityType: "credential",
    entityId: credentialId,
    metadata: { secret_changed: secretChanged },
  });
  revalidatePath("/projetos", "layout");
  redirect(backTo(formData, "/dashboard"));
}

export async function deleteCredential(credentialId: string): Promise<FormState> {
  const session = await requireMaster();
  const id = z.uuid().parse(credentialId);
  const supabase = await createClient();
  const { error, count } = await supabase.from("credentials").delete({ count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, message: error ? friendly(error) : "Credencial não encontrada." };
  await audit({
    action: "credential.deleted",
    actorId: session.userId,
    organizationId: session.organizationId,
    entityType: "credential",
    entityId: id,
  });
  revalidatePath("/projetos", "layout");
  return { ok: true };
}
