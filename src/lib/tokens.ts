import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** Token aleatório de 256 bits em base64url (43 caracteres). */
export const newToken = () => randomBytes(32).toString("base64url");

/** Só o hash SHA-256 é guardado no banco; o token em si vai apenas no link. */
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Comparação em tempo constante (para o token de instalação). */
export function safeEqual(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}
