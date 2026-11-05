"use client";

import { useTransition } from "react";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/dashboard/panel";
import { revokeInvitation } from "@/server/member-actions";
import { cn } from "@/lib/utils";

export type InvitationView = {
  id: string;
  full_name: string | null;
  username: string | null;
  email: string | null;
  role: "master" | "viewer";
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
  created_at: string;
};

function status(i: InvitationView) {
  if (i.accepted_at) return { label: "Aceito", cls: "bg-success-soft text-success", open: false };
  if (i.revoked_at) return { label: "Cancelado", cls: "bg-muted text-muted-foreground", open: false };
  if (new Date(i.expires_at) < new Date())
    return { label: "Expirado", cls: "bg-muted text-muted-foreground", open: false };
  return { label: "Pendente", cls: "bg-warning-soft text-warning", open: true };
}

const date = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" }).format(
    new Date(iso)
  );

export function InvitationList({ items }: { items: InvitationView[] }) {
  const [pending, start] = useTransition();

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-[0.9375rem] font-semibold">Convites enviados</h2>
      {items.length === 0 ? (
        <EmptyState icon={Mail} title="Nenhum convite ainda" description="Os convites gerados aparecem aqui." />
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((i) => {
            const s = status(i);
            return (
              <li
                key={i.id}
                className="flex items-center gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/[0.06]"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">
                    {i.full_name ?? i.email} {i.username && <span className="text-muted-foreground">@{i.username}</span>}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <span className={cn("rounded-full px-2 py-0.5 text-[0.6875rem] font-medium", s.cls)}>
                      {s.label}
                    </span>
                    <span>{i.role === "master" ? "Mestre" : "Visualizador"}</span>
                    <span>· vence {date(i.expires_at)}</span>
                  </div>
                </div>
                {s.open && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-10 text-destructive"
                    disabled={pending}
                    onClick={() => start(() => revokeInvitation(i.id))}
                  >
                    Cancelar
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
