import { createHmac, randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";

/**
 * PIN de 6 dígitos com proteção em camadas:
 * - hash scrypt (memória alta) com salt individual;
 * - "pepper": HMAC com AUTH_PEPPER, segredo que só existe no servidor. Quem copiar
 *   só o banco não consegue testar as 1 milhão de combinações offline;
 * - bloqueio progressivo após tentativas erradas (ver nextLockState).
 * Não importar no navegador: usa node:crypto e o segredo do servidor.
 */

const SCRYPT = { N: 2 ** 15, r: 8, p: 1, keyLen: 32 } as const;
export const MAX_ATTEMPTS = 5;
const BASE_LOCK_MS = 15 * 60_000;
const MAX_LOCK_MS = 24 * 60 * 60_000;

function pepper(): Buffer {
  const value = process.env.AUTH_PEPPER;
  if (!value || value.length < 32) throw new Error("AUTH_PEPPER ausente ou curto");
  return Buffer.from(value);
}

const peppered = (purpose: string, secret: string) =>
  createHmac("sha256", pepper()).update(`${purpose}:${secret}`).digest();

/** Gera "scrypt$N$r$p$salt$hash" para um PIN ou código de ativação. */
export function hashSecret(secret: string, purpose: "pin" | "activation"): string {
  const salt = randomBytes(16);
  const hash = scryptSync(peppered(purpose, secret), salt, SCRYPT.keyLen, {
    N: SCRYPT.N,
    r: SCRYPT.r,
    p: SCRYPT.p,
    maxmem: 64 * 1024 * 1024,
  });
  return ["scrypt", SCRYPT.N, SCRYPT.r, SCRYPT.p, salt.toString("base64url"), hash.toString("base64url")].join("$");
}

export function verifySecret(secret: string, stored: string | null, purpose: "pin" | "activation"): boolean {
  if (!stored) return false;
  const [algo, n, r, p, salt, hash] = stored.split("$");
  if (algo !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64url");
  const actual = scryptSync(peppered(purpose, secret), Buffer.from(salt, "base64url"), expected.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
    maxmem: 64 * 1024 * 1024,
  });
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/**
 * Senha interna do Supabase Auth para o usuário. Derivada do pepper: só o servidor
 * do app consegue abrir a sessão, e só depois de conferir o PIN.
 */
export function internalAuthPassword(userId: string): string {
  return createHmac("sha256", pepper()).update(`auth-password:${userId}`).digest("base64url") + "Aa1";
}

/** PIN: exatamente 6 números, sem sequências óbvias (000000, 123456, 654321…). */
export function pinProblem(pin: string): string | null {
  if (!/^\d{6}$/.test(pin)) return "O PIN deve ter exatamente 6 números";
  if (/^(\d)\1{5}$/.test(pin)) return "Evite repetir o mesmo número";
  const digits = [...pin].map(Number);
  const step = digits[1] - digits[0];
  if (Math.abs(step) === 1 && digits.every((d, i) => i === 0 || d - digits[i - 1] === step)) {
    return "Evite sequências como 123456";
  }
  return null;
}

/** Código de ativação de 8 dígitos (uso único, primeiro acesso). */
export const newActivationCode = () =>
  Array.from({ length: 8 }, () => randomInt(0, 10)).join("");

export type LockState = { failedAttempts: number; lockCount: number; lockedUntil: Date | null };

/** Após MAX_ATTEMPTS erros seguidos, bloqueia: 15 min, 30 min, 1 h… até 24 h. */
export function nextLockState(current: LockState, now = new Date()): LockState {
  const failed = current.failedAttempts + 1;
  if (failed < MAX_ATTEMPTS) return { ...current, failedAttempts: failed };
  const ms = Math.min(BASE_LOCK_MS * 2 ** current.lockCount, MAX_LOCK_MS);
  return { failedAttempts: 0, lockCount: current.lockCount + 1, lockedUntil: new Date(now.getTime() + ms) };
}

export const isLocked = (lockedUntil: Date | null, now = new Date()) =>
  lockedUntil !== null && lockedUntil.getTime() > now.getTime();
