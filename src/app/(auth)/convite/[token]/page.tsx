import type { Metadata } from "next";
import Link from "next/link";
import { MailX } from "lucide-react";
import { createAdminClient } from "@/lib/supabase/admin";
import { hashToken } from "@/lib/tokens";
import { AcceptForm } from "./accept-form";

export const metadata: Metadata = { title: "Convite" };

const roleLabel = { master: "Administrador mestre", viewer: "Visualizador" } as const;

export default async function InvitationPage({ params }: PageProps<"/convite/[token]">) {
  const { token } = await params;
  const valid = /^[A-Za-z0-9_-]{43}$/.test(token);

  const { data: invitation } = valid
    ? await createAdminClient()
        .from("invitations")
        .select("full_name, username, role, expires_at, accepted_at, revoked_at, organizations(name)")
        .eq("token_hash", hashToken(token))
        .maybeSingle()
    : { data: null };

  if (
    !invitation?.username ||
    invitation.accepted_at ||
    invitation.revoked_at ||
    new Date(invitation.expires_at) < new Date()
  ) {
    return (
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="grid size-12 place-items-center rounded-2xl bg-danger-soft text-danger">
          <MailX className="size-6" />
        </span>
        <h1 className="text-xl font-bold">Convite indisponível</h1>
        <p className="text-sm text-muted-foreground">
          Este convite expirou, já foi usado ou foi cancelado. Peça um novo ao administrador.
        </p>
        <Link href="/login" className="mt-2 text-sm font-medium text-primary hover:underline">
          Ir para o login
        </Link>
      </div>
    );
  }

  const role = invitation.role as keyof typeof roleLabel;
  const org = (invitation.organizations as { name?: string } | null)?.name ?? "MKT Center";

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Olá, {invitation.full_name ?? invitation.username}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Acesso como <strong className="text-foreground">{roleLabel[role]}</strong> em {org}.
        </p>
      </div>
      <AcceptForm token={token} username={invitation.username} />
    </>
  );
}
