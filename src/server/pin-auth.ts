import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { isLocked, nextLockState, verifySecret } from "@/lib/pin-crypto";
import { audit } from "@/server/audit";

export type PinRow = {
  user_id: string;
  pin_hash: string | null;
  activation_hash: string | null;
  activation_expires_at: string | null;
  failed_attempts: number;
  lock_count: number;
  locked_until: string | null;
};

export type PinAccount = {
  profile: { id: string; full_name: string; email: string | null };
  organizationId: string;
  pin: PinRow;
};

export const lockMessage = (until: Date) => {
  const minutes = Math.max(1, Math.ceil((until.getTime() - Date.now()) / 60_000));
  return `Muitas tentativas erradas. Tente novamente em ${minutes} minuto(s) ou peça a um administrador um novo código de ativação.`;
};

/** Conta ativa (perfil + filiação ativa + registro de PIN), por usuário ou id. */
export async function loadPinAccount(by: { username: string } | { userId: string }): Promise<PinAccount | null> {
  const admin = createAdminClient();
  const query = admin.from("profiles").select("id, full_name, email, status");
  const { data: profile } = await ("username" in by
    ? query.eq("username", by.username)
    : query.eq("id", by.userId)
  ).maybeSingle();
  if (!profile || profile.status !== "active") return null;

  const [{ data: member }, { data: pin }] = await Promise.all([
    admin
      .from("organization_members")
      .select("organization_id")
      .eq("user_id", profile.id)
      .eq("status", "active")
      .maybeSingle(),
    admin.from("auth_pins").select("*").eq("user_id", profile.id).maybeSingle<PinRow>(),
  ]);
  if (!member || !pin) return null;
  return { profile, organizationId: member.organization_id as string, pin };
}

/** Registra um erro e aplica o bloqueio progressivo. Devolve a data do bloqueio, se houver. */
export async function registerPinFailure(account: PinAccount, reason: string) {
  const next = nextLockState({
    failedAttempts: account.pin.failed_attempts,
    lockCount: account.pin.lock_count,
    lockedUntil: account.pin.locked_until ? new Date(account.pin.locked_until) : null,
  });
  await createAdminClient()
    .from("auth_pins")
    .update({
      failed_attempts: next.failedAttempts,
      lock_count: next.lockCount,
      locked_until: next.lockedUntil?.toISOString() ?? null,
    })
    .eq("user_id", account.profile.id);
  await audit({
    action: "auth.login_failed",
    actorId: account.profile.id,
    organizationId: account.organizationId,
    metadata: { reason, locked: Boolean(next.lockedUntil) },
  });
  return next.lockedUntil;
}

/**
 * Confere o PIN com bloqueio compartilhado (login e desbloqueio do cofre usam o
 * mesmo contador). Em caso de acerto, zera as tentativas.
 */
export async function checkPin(
  account: PinAccount,
  pin: string,
  reason: string,
  wrongMessage: string
): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!account.pin.pin_hash) return { ok: false, message: wrongMessage };
  const lockedUntil = account.pin.locked_until ? new Date(account.pin.locked_until) : null;
  if (isLocked(lockedUntil)) return { ok: false, message: lockMessage(lockedUntil!) };

  if (!verifySecret(pin, account.pin.pin_hash, "pin")) {
    const until = await registerPinFailure(account, reason);
    return { ok: false, message: until ? lockMessage(until) : wrongMessage };
  }

  if (account.pin.failed_attempts || account.pin.lock_count || account.pin.locked_until) {
    await createAdminClient()
      .from("auth_pins")
      .update({ failed_attempts: 0, lock_count: 0, locked_until: null })
      .eq("user_id", account.profile.id);
  }
  return { ok: true };
}
