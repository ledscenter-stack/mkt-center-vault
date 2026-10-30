import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email({ error: "Informe um e-mail válido" }));

/** Mesma regra do Supabase Auth (config.toml): 12+ caracteres, maiúscula, minúscula e número. */
export const newPasswordSchema = z
  .string()
  .min(12, { error: "Use pelo menos 12 caracteres" })
  .max(128, { error: "Use no máximo 128 caracteres" })
  .regex(/[a-z]/, { error: "Inclua uma letra minúscula" })
  .regex(/[A-Z]/, { error: "Inclua uma letra maiúscula" })
  .regex(/[0-9]/, { error: "Inclua um número" });

export const fullNameSchema = z
  .string()
  .trim()
  .min(2, { error: "Informe o nome completo" })
  .max(120);

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, { error: "Informe a senha" }).max(128),
});

const confirmation = {
  password: newPasswordSchema,
  confirm: z.string(),
};
const passwordsMatch = (v: { password: string; confirm: string }) => v.password === v.confirm;
const mismatch = { error: "As senhas não conferem", path: ["confirm"] };

export const setupSchema = z
  .object({
    setupToken: z.string().min(20, { error: "Token de instalação inválido" }).max(200),
    organizationName: z.string().trim().min(2).max(120),
    fullName: fullNameSchema,
    email: emailSchema,
    ...confirmation,
  })
  .refine(passwordsMatch, mismatch);

export const acceptInvitationSchema = z
  .object({
    token: z.string().regex(/^[A-Za-z0-9_-]{43}$/, { error: "Convite inválido" }),
    fullName: fullNameSchema,
    ...confirmation,
  })
  .refine(passwordsMatch, mismatch);

export const resetPasswordSchema = z.object(confirmation).refine(passwordsMatch, mismatch);

export const invitationSchema = z.object({
  email: emailSchema,
  role: z.enum(["master", "viewer"]),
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
