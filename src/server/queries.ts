import "server-only";
import type { CategoryGroup } from "@/lib/categories";
import { createClient } from "@/lib/supabase/server";

/**
 * Consultas de leitura, sempre com a sessão do usuário (RLS decide o que aparece).
 * Nunca selecionam colunas cifradas — só a informação de que o campo existe.
 */

export type ClientRow = {
  id: string;
  name: string;
  company_name: string | null;
  document: string | null;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  address: string | null;
  notes: string | null;
  status: "active" | "inactive";
  created_at: string;
};

export type { CategoryGroup };
export type Category = { id: string; group: CategoryGroup; name: string };

export type CredentialRow = {
  id: string;
  client_id: string;
  client_name: string;
  category_id: string;
  category_name: string;
  category_group: CategoryGroup;
  service_name: string;
  access_url: string | null;
  username: string | null;
  login_email: string | null;
  status: "active" | "inactive";
  has_secret: boolean;
  has_recovery: boolean;
  has_notes: boolean;
  /** Senha sem troca há mais de REVIEW_DAYS dias (alerta de revisão). */
  stale: boolean;
  secret_changed_at: string;
  updated_at: string;
};

const CLIENT_COLUMNS =
  "id, name, company_name, document, contact_name, email, phone, whatsapp, address, notes, status, created_at";

export async function listClients(search?: string) {
  const supabase = await createClient();
  let query = supabase.from("clients").select(CLIENT_COLUMNS).order("name");
  if (search) query = query.or(`name.ilike.%${escapeLike(search)}%,company_name.ilike.%${escapeLike(search)}%`);
  const { data } = await query;
  return (data ?? []) as ClientRow[];
}

export async function getClient(id: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("clients").select(CLIENT_COLUMNS).eq("id", id).maybeSingle();
  return data as ClientRow | null;
}

export async function listCategories() {
  const supabase = await createClient();
  const { data } = await supabase.from("credential_categories").select('id, "group", name').order("name");
  return (data ?? []) as Category[];
}

export async function listCredentials(filter: { clientId?: string; group?: string; search?: string } = {}) {
  const supabase = await createClient();
  let query = supabase
    .from("credentials")
    .select(
      `id, client_id, category_id, service_name, access_url, username, login_email, status,
       secret_ciphertext, recovery_ciphertext, notes_ciphertext, secret_changed_at, updated_at,
       clients(name), credential_categories("group", name)`
    )
    .order("service_name");
  if (filter.clientId) query = query.eq("client_id", filter.clientId);
  if (filter.search) {
    const s = escapeLike(filter.search);
    query = query.or(`service_name.ilike.%${s}%,username.ilike.%${s}%,login_email.ilike.%${s}%,access_url.ilike.%${s}%`);
  }
  const { data } = await query;

  const rows = ((data ?? []) as unknown as RawCredential[]).map(toRow);
  return filter.group ? rows.filter((r) => r.category_group === filter.group) : rows;
}

export async function getCredential(id: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("credentials")
    .select(
      `id, client_id, category_id, service_name, access_url, username, login_email, status,
       secret_ciphertext, recovery_ciphertext, notes_ciphertext, secret_changed_at, updated_at,
       clients(name), credential_categories("group", name)`
    )
    .eq("id", id)
    .maybeSingle();
  return data ? toRow(data as unknown as RawCredential) : null;
}

const REVIEW_DAYS = 180;

type RawCredential = Omit<CredentialRow, "client_name" | "category_name" | "category_group" | "has_secret" | "has_recovery" | "has_notes" | "stale"> & {
  secret_ciphertext: string | null;
  recovery_ciphertext: string | null;
  notes_ciphertext: string | null;
  clients: { name: string } | null;
  credential_categories: { group: CategoryGroup; name: string } | null;
};

/** Descarta as cifras: a interface só sabe SE existe segredo. */
function toRow(r: RawCredential): CredentialRow {
  const { secret_ciphertext, recovery_ciphertext, notes_ciphertext, clients, credential_categories, ...rest } = r;
  return {
    ...rest,
    client_name: clients?.name ?? "",
    category_name: credential_categories?.name ?? "",
    category_group: credential_categories?.group ?? "other",
    has_secret: Boolean(secret_ciphertext),
    has_recovery: Boolean(recovery_ciphertext),
    has_notes: Boolean(notes_ciphertext),
    stale: Date.now() - new Date(rest.secret_changed_at).getTime() > REVIEW_DAYS * 86_400_000,
  };
}

/** Evita que % e _ digitados virem curingas, e vírgula/parênteses quebrem o filtro. */
const escapeLike = (v: string) => v.replace(/[%_\\,()]/g, " ").trim().slice(0, 80);
