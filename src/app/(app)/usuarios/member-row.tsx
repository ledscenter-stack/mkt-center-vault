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
import { resetAccess, setMemberStatus } from "@/server/member-actions";
import { cn } from "@/lib/utils";

export type MemberView = {
  id: string;
  role: "master" | "viewer";
  status: "active" | "inactive";
  fullName: string;
  username: string;
  recoveryEmail: string | null;
  access: "active" | "pending" | "locked";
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
  const [code, setCode] = useState<string | null>(null);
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
          <div className="truncate text-xs text-muted-foreground">
            @{member.username}
            {member.recoveryEmail ? ` · ${member.recoveryEmail}` : " · sem e-mail de recuperação"}
          </div>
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
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[11px] font-medium",
                member.access === "active" && "bg-success-soft text-success",
                member.access === "pending" && "bg-warning-soft text-warning",
                member.access === "locked" && "bg-danger-soft text-danger"
              )}
            >
              {member.access === "active" ? "PIN criado" : member.access === "pending" ? "Aguardando 1º acesso" : "Bloqueado"}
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
                    const r = await resetAccess(member.id);
                    if (r.ok && r.data?.code) setCode(r.data.code);
                    else toast.error(r.message ?? "Falha ao gerar código");
                  })
                }
              >
                <KeyRound /> Novo código de ativação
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
      {code && (
        <div className="mt-3 rounded-xl border bg-muted/50 p-3">
          <p className="text-xs text-muted-foreground">
            Código de ativação de {member.fullName} (vale 7 dias, uso único). Envie só para essa
            pessoa — ele não será mostrado de novo.
          </p>
          <div className="mt-2 font-mono text-2xl font-bold tracking-[0.3em] select-all">{code}</div>
        </div>
      )}
    </li>
  );
}
