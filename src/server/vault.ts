import "server-only";
import { cookies } from "next/headers";
import { signVaultUnlock, verifyVaultUnlock } from "@/lib/vault-crypto";
import { createClient } from "@/lib/supabase/server";
import type { Session } from "@/server/session";

export const VAULT_COOKIE = "mcv_vault";

export type VaultSettings = {
  autoLockMinutes: number;
  revealSeconds: number;
  clipboardClearSeconds: number;
};

export async function getVaultSettings(): Promise<VaultSettings> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("security_settings")
    .select("vault_auto_lock_minutes, reveal_seconds, clipboard_clear_seconds")
    .maybeSingle();
  return {
    autoLockMinutes: data?.vault_auto_lock_minutes ?? 10,
    revealSeconds: data?.reveal_seconds ?? 20,
    clipboardClearSeconds: data?.clipboard_clear_seconds ?? 30,
  };
}

/** Momento em que o cofre volta a bloquear, ou null se está bloqueado. */
export async function vaultUnlockedUntil(session: Session): Promise<number | null> {
  const token = (await cookies()).get(VAULT_COOKIE)?.value;
  return verifyVaultUnlock(token, session.userId, session.sessionId);
}

/** Abre (ou prolonga) o cofre por `minutes` — cookie httpOnly, só deste aparelho e sessão. */
export async function setVaultUnlocked(session: Session, minutes: number) {
  const expiresAt = Date.now() + minutes * 60_000;
  (await cookies()).set(VAULT_COOKIE, signVaultUnlock(session.userId, session.sessionId, expiresAt), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    expires: new Date(expiresAt),
  });
  return expiresAt;
}

export async function clearVaultUnlock() {
  (await cookies()).delete(VAULT_COOKIE);
}
