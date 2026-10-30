import { z } from "zod";

/** Texto opcional: vazio vira null. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Máximo de ${max} caracteres` })
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .default(null);

const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .transform((v) => (v === "" ? null : v))
  .pipe(z.email({ error: "E-mail inválido" }).nullable())
  .default(null);

const optionalUrl = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : /^[a-z]+:\/\//i.test(v) ? v : `https://${v}`))
  .pipe(z.url({ protocol: /^https?$/, error: "Endereço inválido" }).max(2048).nullable())
  .default(null);

/** CPF (11) ou CNPJ (14) — guarda só os números. */
const document = z
  .string()
  .transform((v) => v.replace(/\D/g, ""))
  .refine((v) => v === "" || v.length === 11 || v.length === 14, { error: "CPF tem 11 números e CNPJ tem 14" })
  .transform((v) => (v === "" ? null : v))
  .default(null);

export const clientSchema = z.object({
  name: z.string().trim().min(1, { error: "Informe o nome do cliente" }).max(160),
  company_name: optionalText(160),
  document,
  contact_name: optionalText(120),
  email: optionalEmail,
  phone: optionalText(30),
  whatsapp: optionalText(30),
  address: optionalText(300),
  notes: optionalText(4000),
  status: z.enum(["active", "inactive"]).default("active"),
});
export type ClientInput = z.infer<typeof clientSchema>;

export const credentialSchema = z.object({
  client_id: z.uuid({ error: "Escolha o cliente" }),
  category_id: z.uuid({ error: "Escolha a categoria" }),
  service_name: z.string().trim().min(1, { error: "Informe o serviço" }).max(160),
  access_url: optionalUrl,
  username: optionalText(254),
  login_email: optionalEmail,
  /** Segredos: em branco na edição = manter o valor atual. */
  secret: z.string().max(4000).default(""),
  recovery: z.string().max(4000).default(""),
  notes: z.string().max(4000).default(""),
  status: z.enum(["active", "inactive"]).default("active"),
});
export type CredentialInput = z.infer<typeof credentialSchema>;
