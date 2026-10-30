"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { decryptField } from "@/lib/vault-crypto";
import { checkPin, loadPinAccount } from "@/server/pin-auth";
import { requireSession } from "@/server/session";
import {
  clearVaultUnlock,
  getVaultSettings,
  setVaultUnlocked,
  vaultUnlockedUntil,
} from "@/server/vault";

export type UnlockResult = { ok: true; until: number } | { ok: false; message: string };

/** Desbloqueia o cofre com o PIN (mesmo bloqueio por tentativas do login). */
export async function unlockVault(pin: string): Promise<UnlockResult> {
  const session = await requireSession();
  if (!/^\d{6}$/.test(pin)) return { ok: false, message: "Digite os 6 números do PIN." };

  const account = await loadPinAccount({ userId: session.userId });
  if (!account) return { ok: false, message: "Acesso não encontrado." };
  const result = await checkPin(account, pin, "wrong_vault_pin", "PIN incorreto.");
  if (!result.ok) return result;

  const { autoLockMinutes } = await getVaultSettings();
  const until = await setVaultUnlocked(session, autoLockMinutes);
  const supabase = await createClient();
  await supabase.rpc("log_vault_event", { p_action: "vault.unlock" });
  return { ok: true, until };
}

export async function lockVault() {
  const session = await requireSession();
  await clearVaultUnlock();
  const supabase = await createClient();
  await supabase.rpc("log_vault_event", { p_action: "vault.lock" });
  void session;
}

const FIELD_COLUMN = {
  secret: "secret_ciphertext",
  recovery: "recovery_ciphertext",
  notes: "notes_ciphertext",
} as const;

export type RevealResult =
  | { ok: true; value: string; hideAfterSeconds: number; clearClipboardAfterSeconds: number }
  | { ok: false; locked?: boolean; message: string };

/**
 * Revela um segredo. Exige: sessão ativa, cofre desbloqueado e permissão de leitura
 * da credencial (RLS). Registra na auditoria e prolonga o cofre (inatividade).
 */
export async function revealSecret(
  credentialId: string,
  field: keyof typeof FIELD_COLUMN,
  purpose: "reveal" | "copy"
): Promise<RevealResult> {
  const session = await requireSession();
  const id = z.uuid().safeParse(credentialId);
  if (!id.success || !(field in FIELD_COLUMN)) return { ok: false, message: "Pedido inválido." };

  if (!(await vaultUnlockedUntil(session))) {
    return { ok: false, locked: true, message: "Cofre bloqueado. Digite seu PIN." };
  }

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
  await setVaultUnlocked(session, settings.autoLockMinutes);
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
