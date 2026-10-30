"use client";

import { Lock, LockOpen } from "lucide-react";
import { useVault } from "@/components/vault/vault-provider";
import { cn } from "@/lib/utils";

/** Estado do cofre com ação de abrir/bloquear (barra lateral). */
export function VaultStatus({ className }: { className?: string }) {
  const vault = useVault();
  const Icon = vault.unlocked ? LockOpen : Lock;

  return (
    <button
      type="button"
      onClick={() => (vault.unlocked ? void vault.lock() : void vault.ensureUnlocked())}
      className={cn(
        "flex w-full items-center gap-3 rounded-lg bg-sidebar-accent px-3 py-2.5 text-left transition-colors hover:bg-sidebar-accent/70",
        className
      )}
    >
      <Icon className={cn("size-4", vault.unlocked ? "text-success" : "text-sidebar-muted")} />
      <span className="min-w-0 text-xs">
        <span className="block font-medium">{vault.unlocked ? "Cofre aberto" : "Cofre bloqueado"}</span>
        <span className="block truncate text-sidebar-muted">
          {vault.unlocked ? "Toque para bloquear agora" : "Toque para desbloquear com o PIN"}
        </span>
      </span>
    </button>
  );
}
