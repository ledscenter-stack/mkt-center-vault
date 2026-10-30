import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Cifra dos segredos das credenciais (senha, código de recuperação, observações).
 *
 * - AES-256-GCM (node:crypto/OpenSSL), nonce aleatório de 96 bits por operação.
 * - Chaves mestras FORA do banco: VAULT_KEYS="1:<base64 32 bytes>,2:<...>" (env do servidor).
 *   A de maior número cifra; as anteriores continuam decifrando (rotação de chave).
 * - Formato versionado: "v1.<id da chave>.<nonce>.<ciphertext+tag>" (base64url).
 * - AAD = organização + credencial + campo: copiar um texto cifrado para outra
 *   credencial ou outro campo faz a decifração falhar (proteção contra adulteração).
 * Só o servidor importa este módulo.
 */

const FORMAT = "v1";

type Keyring = { current: number; keys: Map<number, Buffer> };

function keyring(): Keyring {
  const raw = process.env.VAULT_KEYS;
  if (!raw) throw new Error("VAULT_KEYS ausente");
  const keys = new Map<number, Buffer>();
  for (const part of raw.split(",")) {
    const [id, b64] = part.trim().split(":");
    const key = Buffer.from(b64 ?? "", "base64");
    if (!/^\d+$/.test(id ?? "") || key.length !== 32) throw new Error("VAULT_KEYS malformado");
    keys.set(Number(id), key);
  }
  return { current: Math.max(...keys.keys()), keys };
}

export type FieldContext = {
  organizationId: string;
  credentialId: string;
  field: "secret" | "recovery" | "notes";
};

const aad = (ctx: FieldContext) =>
  Buffer.from(`mcv:${FORMAT}|${ctx.organizationId}|${ctx.credentialId}|${ctx.field}`);

export function encryptField(plaintext: string, ctx: FieldContext): string {
  const { current, keys } = keyring();
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keys.get(current)!, nonce);
  cipher.setAAD(aad(ctx));
  const body = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final(), cipher.getAuthTag()]);
  return [FORMAT, current, nonce.toString("base64url"), body.toString("base64url")].join(".");
}

export function decryptField(token: string, ctx: FieldContext): string {
  const [format, keyId, nonceB64, bodyB64] = token.split(".");
  if (format !== FORMAT || !keyId || !nonceB64 || !bodyB64) throw new Error("formato de cifra desconhecido");
  const key = keyring().keys.get(Number(keyId));
  if (!key) throw new Error("chave do cofre indisponível");
  const body = Buffer.from(bodyB64, "base64url");
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(nonceB64, "base64url"));
  decipher.setAAD(aad(ctx));
  decipher.setAuthTag(body.subarray(body.length - 16));
  return Buffer.concat([decipher.update(body.subarray(0, body.length - 16)), decipher.final()]).toString("utf8");
}

/** Id da chave usada por um texto cifrado (para saber o que precisa ser recifrado na rotação). */
export const keyIdOf = (token: string) => Number(token.split(".")[1]);

// ---------------------------------------------------------------------------
// Desbloqueio do cofre: cookie assinado, ligado ao usuário E à sessão de login,
// com validade curta (bloqueio automático). Sair ou trocar de sessão invalida.
// ---------------------------------------------------------------------------

function unlockMac(payload: string) {
  const pepper = process.env.AUTH_PEPPER;
  if (!pepper) throw new Error("AUTH_PEPPER ausente");
  return createHmac("sha256", pepper).update(`vault-unlock:${payload}`).digest("base64url");
}

export function signVaultUnlock(userId: string, sessionId: string, expiresAt: number) {
  const payload = `${userId}.${sessionId}.${expiresAt}`;
  return `${payload}.${unlockMac(payload)}`;
}

export function verifyVaultUnlock(
  token: string | undefined,
  userId: string,
  sessionId: string,
  now = Date.now()
): number | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [uid, sid, exp, mac] = parts;
  const expected = unlockMac(`${uid}.${sid}.${exp}`);
  const ok =
    mac.length === expected.length && timingSafeEqual(Buffer.from(mac), Buffer.from(expected));
  if (!ok || uid !== userId || sid !== sessionId) return null;
  const expiresAt = Number(exp);
  return expiresAt > now ? expiresAt : null;
}
