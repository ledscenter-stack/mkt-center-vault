"use client";

import { useTransition } from "react";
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
import { UserAvatar } from "@/components/shared/user-avatar";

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
  const active = member.status === "active";

  return (
    <li className="rounded-2xl bg-card p-4 ring-1 ring-foreground/[0.06]">
      <div className="flex items-center gap-3">
        <UserAvatar username={member.username} name={member.fullName} highlight={member.role === "master"} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="truncate text-sm font-semibold">{member.fullName}</span>
            {member.isSelf && <span className="text-xs text-muted-foreground">(você)</span>}
          </div>
          <div className="truncate text-xs text-muted-foreground">
            @{member.username}
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <span className="rounded-full bg-accent px-2 py-0.5 text-[0.6875rem] font-medium text-accent-foreground">
              {member.role === "master" ? "Mestre" : "Visualizador"}
            </span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[0.6875rem] font-medium",
                active ? "bg-success-soft text-success" : "bg-muted text-muted-foreground"
              )}
            >
              {active ? "Ativo" : "Inativo"}
            </span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[0.6875rem] font-medium",
                member.access === "active" && "bg-success-soft text-success",
                member.access === "pending" && "bg-warning-soft text-warning",
                member.access === "locked" && "bg-danger-soft text-danger"
              )}
            >
              {member.access === "active" ? "PIN criado" : member.access === "pending" ? "Aguardando criar PIN" : "Bloqueado"}
            </span>
            <span className="px-1 py-0.5 text-[0.6875rem] text-muted-foreground">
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
                    if (!confirm(`Redefinir o PIN de ${member.fullName}? Ele(a) criará um novo PIN no próximo acesso — avise para fazer isso logo.`)) return;
                    const r = await resetAccess(member.id);
                    if (r.ok) toast.success(`PIN de ${member.fullName} apagado. No próximo acesso será criado um novo.`);
                    else toast.error(r.message ?? "Falha ao redefinir");
                  })
                }
              >
                <KeyRound /> Redefinir PIN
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
    </li>
  );
}
