import "server-only";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";

export type AuditAction =
  | "auth.login"
  | "auth.login_failed"
  | "auth.logout"
  | "auth.password_reset_requested"
  | "auth.pin_created"
  | "auth.pin_changed"
  | "auth.access_reset"
  | "setup.first_master"
  | "invitation.created"
  | "invitation.revoked"
  | "invitation.accepted"
  | "member.status_changed"
  | "member.role_changed"
  | "client.created"
  | "client.updated"
  | "client.deleted"
  | "credential.created"
  | "credential.updated"
  | "credential.deleted"
  | "media.uploaded"
  | "media.deleted";

/**
 * Grava um evento na auditoria (tabela somente-inserção).
 * Nunca recebe senhas, tokens ou chaves — só identificadores e contexto.
 * Falha de auditoria não derruba a ação do usuário, mas é registrada no log do servidor.
 */
export async function audit(event: {
  action: AuditAction;
  organizationId?: string | null;
  actorId?: string | null;
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, string | number | boolean | null>;
}) {
  try {
    const h = await headers();
    const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
    const userAgent = h.get("user-agent")?.slice(0, 400) ?? null;

    const { error } = await createAdminClient()
      .from("audit_logs")
      .insert({
        action: event.action,
        organization_id: event.organizationId ?? null,
        actor_id: event.actorId ?? null,
        entity_type: event.entityType ?? null,
        entity_id: event.entityId ?? null,
        ip,
        user_agent: userAgent,
        metadata: event.metadata ?? {},
      });
    if (error) console.error("[audit] falha ao gravar", event.action, error.code);
  } catch (e) {
    console.error("[audit] falha ao gravar", event.action, (e as Error).name);
  }
}
