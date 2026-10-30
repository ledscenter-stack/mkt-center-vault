"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { decryptField } from "@/lib/vault-crypto";
import { requireSession } from "@/server/session";
import { getVaultSettings } from "@/server/vault";

const FIELD_COLUMN = {
  secret: "secret_ciphertext",
  recovery: "recovery_ciphertext",
  notes: "notes_ciphertext",
} as const;

export type RevealResult =
  | { ok: true; value: string; hideAfterSeconds: number; clearClipboardAfterSeconds: number }
  | { ok: false; message: string };

/**
 * Revela um segredo. Exige sessão ativa (entrada com PIN) e permissão de leitura da
 * credencial (RLS). Decisão da MKT: sem pedir o PIN de novo. Tudo fica na auditoria.
 */
export async function revealSecret(
  credentialId: string,
  field: keyof typeof FIELD_COLUMN,
  purpose: "reveal" | "copy"
): Promise<RevealResult> {
  const session = await requireSession();
  const id = z.uuid().safeParse(credentialId);
  if (!id.success || !(field in FIELD_COLUMN)) return { ok: false, message: "Pedido inválido." };

  const supabase = await createClient();
  const column = FIELD_COLUMN[field];
  const { data } = await supabase
    .from("credentials")
    .select(`id, organization_id, ${column}`)
    .eq("id", id.data)
    .maybeSingle();
  const token = (data as Record<string, string | null> | null)?.[column];
  if (!data || !token) return { ok: false, message: "Nada cadastrado neste campo." };

  let value: string;
  try {
    value = decryptField(token, {
      organizationId: (data as { organization_id: string }).organization_id,
      credentialId: id.data,
      field,
    });
  } catch {
    return { ok: false, message: "Não foi possível abrir este segredo (dado inválido ou chave ausente)." };
  }

  const { error } = await supabase.rpc("log_vault_event", {
    p_action: purpose === "copy" ? "credential.copy_secret" : "credential.reveal",
    p_credential_id: id.data,
    p_metadata: { field },
  });
  if (error) return { ok: false, message: "Sem permissão para esta credencial." };

  const settings = await getVaultSettings();
  void session;
  return {
    ok: true,
    value,
    hideAfterSeconds: settings.revealSeconds,
    clearClipboardAfterSeconds: settings.clipboardClearSeconds,
  };
}

/** Registra a cópia do nome de usuário (não é segredo, mas fica no histórico). */
export async function logUsernameCopy(credentialId: string) {
  await requireSession();
  const id = z.uuid().safeParse(credentialId);
  if (!id.success) return;
  const supabase = await createClient();
  await supabase.rpc("log_vault_event", { p_action: "credential.copy_username", p_credential_id: id.data });
}
