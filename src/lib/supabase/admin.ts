import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabasePublicEnv } from "@/lib/env";

/**
 * Cliente com a chave secreta (ignora RLS). Uso restrito a:
 * instalação, aceite de convite, links de redefinição e gravação de auditoria.
 * `server-only` impede que este módulo chegue ao navegador.
 */
export function createAdminClient() {
  const env = supabasePublicEnv();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!env || !secret) throw new Error("Supabase não configurado");

  return createClient(env.url, secret, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
