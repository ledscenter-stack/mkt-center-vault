import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email({ error: "Informe um e-mail válido" }));

/** E-mail opcional: campo vazio vira undefined. */
const optionalEmail = z
  .string()
  .trim()
  .transform((v) => (v === "" ? undefined : v))
  .pipe(emailSchema.optional());

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{2,32}$/, { error: "Use 2 a 32 letras minúsculas, números, ponto ou hífen" });

export const fullNameSchema = z
  .string()
  .trim()
  .min(2, { error: "Informe o nome" })
  .max(120);

/** Mesma regra de src/lib/pin-crypto.ts (pinProblem). */
export const pinSchema = z
  .string()
  .regex(/^\d{6}$/, { error: "O PIN deve ter exatamente 6 números" })
  .refine((v) => !/^(\d)\1{5}$/.test(v), { error: "Evite repetir o mesmo número" })
  .refine((v) => !["012345", "123456", "234567", "345678", "456789", "987654", "876543", "765432", "654321", "543210"].includes(v), {
    error: "Evite sequências como 123456",
  });

const confirmedPin = {
  pin: pinSchema,
  confirm: z.string(),
};
const pinsMatch = (v: { pin: string; confirm: string }) => v.pin === v.confirm;
const mismatch = { error: "Os PINs não conferem", path: ["confirm"] };

export const loginPinSchema = z.object({
  username: usernameSchema,
  pin: z.string().regex(/^\d{6}$/, { error: "Digite os 6 números do PIN" }),
});

export const activationSchema = z
  .object({
    username: usernameSchema,
    code: z.string().trim().regex(/^\d{8}$/, { error: "O código de ativação tem 8 números" }),
    email: optionalEmail,
    ...confirmedPin,
  })
  .refine(pinsMatch, mismatch);

export const forgotPinSchema = z.object({
  username: usernameSchema,
  email: emailSchema,
});

export const newPinSchema = z.object(confirmedPin).refine(pinsMatch, mismatch);

export const acceptInvitationSchema = z
  .object({
    token: z.string().regex(/^[A-Za-z0-9_-]{43}$/, { error: "Convite inválido" }),
    email: optionalEmail,
    ...confirmedPin,
  })
  .refine(pinsMatch, mismatch);

export const invitationSchema = z.object({
  fullName: fullNameSchema,
  username: usernameSchema,
  email: optionalEmail,
  clientIds: z.array(z.uuid()).max(500).default([]),
  projectIds: z.array(z.uuid()).max(500).default([]),
  expiresInDays: z.coerce.number().int().min(1).max(14).default(7),
});

export type FormState = {
  ok?: boolean;
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  /** Dado extra para a interface (ex.: link de convite gerado). */
  data?: Record<string, string>;
};

export function fieldErrors(error: z.ZodError): FormState {
  return { ok: false, fieldErrors: z.flattenError(error).fieldErrors as FormState["fieldErrors"] };
}
