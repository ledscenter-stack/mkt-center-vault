import { randomBytes } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  decryptField,
  encryptField,
  keyIdOf,
  signVaultUnlock,
  verifyVaultUnlock,
  type FieldContext,
} from "../../src/lib/vault-crypto";

const key1 = randomBytes(32).toString("base64");
const key2 = randomBytes(32).toString("base64");
const ctx: FieldContext = {
  organizationId: "11111111-1111-1111-1111-111111111111",
  credentialId: "22222222-2222-2222-2222-222222222222",
  field: "secret",
};

beforeEach(() => {
  process.env.VAULT_KEYS = `1:${key1}`;
  process.env.AUTH_PEPPER = "pepper-de-teste-com-mais-de-32-caracteres-123";
});

describe("cifra dos segredos", () => {
  it("cifra e decifra (inclusive acentos e símbolos)", () => {
    const secret = "S3nh@ Ção ✓ 🔐";
    expect(decryptField(encryptField(secret, ctx), ctx)).toBe(secret);
  });

  it("formato versionado e sem o texto puro", () => {
    const token = encryptField("minha-senha", ctx);
    expect(token).toMatch(/^v1\.1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
    expect(token).not.toContain("minha-senha");
  });

  it("nonce único: a mesma senha gera cifras diferentes", () => {
    expect(encryptField("igual", ctx)).not.toBe(encryptField("igual", ctx));
  });

  it("recusa cifra copiada para outra credencial", () => {
    const token = encryptField("x", ctx);
    expect(() => decryptField(token, { ...ctx, credentialId: "33333333-3333-3333-3333-333333333333" })).toThrow();
  });

  it("recusa cifra trocada de campo (senha → observações)", () => {
    const token = encryptField("x", ctx);
    expect(() => decryptField(token, { ...ctx, field: "notes" })).toThrow();
  });

  it("recusa cifra de outra organização", () => {
    const token = encryptField("x", ctx);
    expect(() => decryptField(token, { ...ctx, organizationId: "44444444-4444-4444-4444-444444444444" })).toThrow();
  });

  it("detecta adulteração do texto cifrado", () => {
    const token = encryptField("valor-original", ctx);
    const parts = token.split(".");
    const body = Buffer.from(parts[3], "base64url");
    body[0] ^= 1;
    parts[3] = body.toString("base64url");
    expect(() => decryptField(parts.join("."), ctx)).toThrow();
  });

  it("sem a chave correta não decifra", () => {
    const token = encryptField("x", ctx);
    process.env.VAULT_KEYS = `1:${key2}`;
    expect(() => decryptField(token, ctx)).toThrow();
  });

  it("rotação: chave nova cifra, chave antiga continua decifrando", () => {
    const old = encryptField("antigo", ctx);
    process.env.VAULT_KEYS = `1:${key1},2:${key2}`;
    const fresh = encryptField("novo", ctx);
    expect(keyIdOf(old)).toBe(1);
    expect(keyIdOf(fresh)).toBe(2);
    expect(decryptField(old, ctx)).toBe("antigo");
    expect(decryptField(fresh, ctx)).toBe("novo");
  });

  it("recusa configuração de chave inválida", () => {
    process.env.VAULT_KEYS = "1:curta";
    expect(() => encryptField("x", ctx)).toThrow(/VAULT_KEYS/);
  });

  it("formato aceito pelo banco (check constraint das colunas *_ciphertext)", () => {
    expect(encryptField("x", ctx)).toMatch(/^v[0-9]+\.[0-9]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  });
});

describe("desbloqueio do cofre", () => {
  const now = 1_800_000_000_000;
  let token = "";
  beforeEach(() => {
    token = signVaultUnlock("user-a", "sessao-1", now + 60_000);
  });

  it("vale para o mesmo usuário e sessão até expirar", () => {
    expect(verifyVaultUnlock(token, "user-a", "sessao-1", now)).toBe(now + 60_000);
    expect(verifyVaultUnlock(token, "user-a", "sessao-1", now + 60_001)).toBeNull();
  });

  it("não vale para outro usuário nem outra sessão", () => {
    expect(verifyVaultUnlock(token, "user-b", "sessao-1", now)).toBeNull();
    expect(verifyVaultUnlock(token, "user-a", "sessao-2", now)).toBeNull();
  });

  it("não aceita validade forjada", () => {
    const forged = token.replace(String(now + 60_000), String(now + 9_999_999));
    expect(verifyVaultUnlock(forged, "user-a", "sessao-1", now)).toBeNull();
    expect(verifyVaultUnlock(undefined, "user-a", "sessao-1", now)).toBeNull();
    expect(verifyVaultUnlock("lixo", "user-a", "sessao-1", now)).toBeNull();
  });
});
