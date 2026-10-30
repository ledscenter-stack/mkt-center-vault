"use client";

import { useState, useTransition } from "react";
import { KeyRound, MoreVertical, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CopyLink } from "@/components/shared/copy-link";
import { createRecoveryLink, setMemberStatus } from "@/server/member-actions";
import { cn } from "@/lib/utils";

export type MemberView = {
  id: string;
  role: "master" | "viewer";
  status: "active" | "inactive";
  fullName: string;
  email: string;
  lastSignInAt: string | null;
  isSelf: boolean;
};

const lastAccess = (iso: string | null) =>
  iso
    ? new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "short",
        timeStyle: "short",
        timeZone: "America/Sao_Paulo",
      }).format(new Date(iso))
    : "nunca entrou";

export function MemberRow({ member }: { member: MemberView }) {
  const [pending, start] = useTransition();
  const [link, setLink] = useState<string | null>(null);
  const active = member.status === "active";

  return (
    <li className="rounded-2xl bg-card p-4 ring-1 ring-foreground/[0.06]">
      <div className="flex items-center gap-3">
        <div
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-full text-sm font-bold",
            member.role === "master" ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
          )}
        >
          {member.fullName.slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="truncate text-sm font-semibold">{member.fullName}</span>
            {member.isSelf && <span className="text-xs text-muted-foreground">(você)</span>}
          </div>
          <div className="truncate text-xs text-muted-foreground">{member.email}</div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-foreground">
              {member.role === "master" ? "Mestre" : "Visualizador"}
            </span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[11px] font-medium",
                active ? "bg-success-soft text-success" : "bg-muted text-muted-foreground"
              )}
            >
              {active ? "Ativo" : "Inativo"}
            </span>
            <span className="px-1 py-0.5 text-[11px] text-muted-foreground">
              Último acesso: {lastAccess(member.lastSignInAt)}
            </span>
          </div>
        </div>
        {!member.isSelf && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-10" disabled={pending} aria-label="Ações">
                <MoreVertical className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onSelect={() =>
                  start(async () => {
                    const r = await createRecoveryLink(member.id);
                    if (r.ok && r.data?.link) setLink(r.data.link);
                    else toast.error(r.message ?? "Falha ao gerar link");
                  })
                }
              >
                <KeyRound /> Gerar link de nova senha
              </DropdownMenuItem>
              <DropdownMenuItem
                variant={active ? "destructive" : "default"}
                onSelect={() =>
                  start(async () => {
                    const r = await setMemberStatus(member.id, active ? "inactive" : "active");
                    if (r.ok) toast.success(active ? "Acesso desativado" : "Acesso reativado");
                    else toast.error(r.message ?? "Falha");
                  })
                }
              >
                {active ? <UserX /> : <UserCheck />} {active ? "Desativar acesso" : "Reativar acesso"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {link && (
        <div className="mt-3">
          <p className="mb-2 text-xs text-muted-foreground">
            Envie este link a {member.fullName}. Ele vale por pouco tempo e só redefine a senha de login.
          </p>
          <CopyLink link={link} shareText="Link para redefinir sua senha do MKT CENTER VAULT" />
        </div>
      )}
    </li>
  );
}
