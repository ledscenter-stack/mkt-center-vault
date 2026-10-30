import { beforeAll, describe, expect, it } from "vitest";
import {
  hashSecret,
  internalAuthPassword,
  isLocked,
  MAX_ATTEMPTS,
  newActivationCode,
  nextLockState,
  type LockState,
  pinProblem,
  verifySecret,
} from "../../src/lib/pin-crypto";

beforeAll(() => {
  process.env.AUTH_PEPPER = "pepper-de-teste-com-mais-de-32-caracteres-123";
});

describe("hash do PIN", () => {
  it("confere o PIN certo e recusa o errado", () => {
    const stored = hashSecret("482915", "pin");
    expect(verifySecret("482915", stored, "pin")).toBe(true);
    expect(verifySecret("482916", stored, "pin")).toBe(false);
  });

  it("usa salt individual: o mesmo PIN gera hashes diferentes", () => {
    expect(hashSecret("482915", "pin")).not.toBe(hashSecret("482915", "pin"));
  });

  it("separa propósitos: hash de ativação não vale como PIN", () => {
    const stored = hashSecret("12345678", "activation");
    expect(verifySecret("12345678", stored, "pin")).toBe(false);
  });

  it("depende do pepper: sem o segredo do servidor o hash não confere", () => {
    const stored = hashSecret("482915", "pin");
    process.env.AUTH_PEPPER = "outro-pepper-totalmente-diferente-com-32+caract";
    expect(verifySecret("482915", stored, "pin")).toBe(false);
    process.env.AUTH_PEPPER = "pepper-de-teste-com-mais-de-32-caracteres-123";
  });

  it("não guarda o PIN em texto puro", () => {
    expect(hashSecret("482915", "pin")).not.toContain("482915");
  });

  it("recusa hash vazio ou malformado", () => {
    expect(verifySecret("482915", null, "pin")).toBe(false);
    expect(verifySecret("482915", "md5$abc", "pin")).toBe(false);
  });
});

describe("regras do PIN", () => {
  it.each(["12345", "1234567", "12a456", "      "])("recusa formato inválido: %s", (pin) => {
    expect(pinProblem(pin)).toMatch(/6 números/);
  });
  it.each(["000000", "777777", "123456", "654321", "345678"])("recusa PIN óbvio: %s", (pin) => {
    expect(pinProblem(pin)).not.toBeNull();
  });
  it.each(["482915", "100200", "135790"])("aceita PIN válido: %s", (pin) => {
    expect(pinProblem(pin)).toBeNull();
  });
});

describe("bloqueio por tentativas", () => {
  const start: LockState = { failedAttempts: 0, lockCount: 0, lockedUntil: null };
  const now = new Date("2026-10-30T12:00:00Z");

  it(`só bloqueia na ${MAX_ATTEMPTS}ª tentativa errada`, () => {
    let state = start;
    for (let i = 1; i < MAX_ATTEMPTS; i++) {
      state = nextLockState(state, now);
      expect(state.lockedUntil).toBeNull();
    }
    state = nextLockState(state, now);
    expect(isLocked(state.lockedUntil, now)).toBe(true);
    expect(state.lockedUntil!.getTime() - now.getTime()).toBe(15 * 60_000);
  });

  it("dobra o tempo a cada novo bloqueio, até 24 h", () => {
    const after2 = nextLockState({ failedAttempts: 4, lockCount: 1, lockedUntil: null }, now);
    expect(after2.lockedUntil!.getTime() - now.getTime()).toBe(30 * 60_000);
    const capped = nextLockState({ failedAttempts: 4, lockCount: 20, lockedUntil: null }, now);
    expect(capped.lockedUntil!.getTime() - now.getTime()).toBe(24 * 60 * 60_000);
  });

  it("bloqueio expira", () => {
    expect(isLocked(new Date(now.getTime() - 1), now)).toBe(false);
  });
});

describe("credenciais internas", () => {
  it("código de ativação tem 8 dígitos", () => {
    expect(newActivationCode()).toMatch(/^\d{8}$/);
  });

  it("senha interna é estável por usuário, forte e diferente entre usuários", () => {
    const a = internalAuthPassword("11111111-1111-1111-1111-111111111111");
    expect(a).toBe(internalAuthPassword("11111111-1111-1111-1111-111111111111"));
    expect(a).not.toBe(internalAuthPassword("22222222-2222-2222-2222-222222222222"));
    expect(a.length).toBeGreaterThanOrEqual(40);
    expect(a).toMatch(/[a-z]/);
    expect(a).toMatch(/[A-Z]/);
    expect(a).toMatch(/[0-9]/);
  });
});
