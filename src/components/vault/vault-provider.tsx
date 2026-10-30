"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Lock, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PinField } from "@/components/auth/pin-field";
import { lockVault, unlockVault } from "@/server/vault-actions";

type VaultContext = {
  unlocked: boolean;
  /** Abre o diálogo de PIN se necessário. Resolve true quando o cofre estiver aberto. */
  ensureUnlocked: () => Promise<boolean>;
  markLocked: () => void;
  /** Avisa que houve atividade no cofre (prolonga o prazo local). */
  touch: () => void;
  lock: () => Promise<void>;
};

const Ctx = createContext<VaultContext | null>(null);

export function useVault() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useVault fora do VaultProvider");
  return ctx;
}

/**
 * Estado do cofre no navegador. A verdade fica no servidor (cookie assinado);
 * aqui só controlamos a interface e o bloqueio por inatividade.
 */
export function VaultProvider({
  initialUntil,
  autoLockMinutes,
  children,
}: {
  initialUntil: number | null;
  autoLockMinutes: number;
  children: React.ReactNode;
}) {
  const [until, setUntil] = useState<number | null>(initialUntil);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);
  const waiters = useRef<((ok: boolean) => void)[]>([]);
  const unlocked = until !== null;

  const settle = (ok: boolean) => {
    waiters.current.splice(0).forEach((resolve) => resolve(ok));
  };

  const ensureUnlocked = useCallback(() => {
    if (until && until > Date.now()) return Promise.resolve(true);
    setError(undefined);
    setOpen(true);
    return new Promise<boolean>((resolve) => waiters.current.push(resolve));
  }, [until]);

  const touch = useCallback(() => setUntil(Date.now() + autoLockMinutes * 60_000), [autoLockMinutes]);
  const markLocked = useCallback(() => setUntil(null), []);

  const lock = useCallback(async () => {
    setUntil(null);
    await lockVault();
  }, []);

  // Bloqueio automático quando o prazo acaba (sem atividade no cofre).
  useEffect(() => {
    if (!until) return;
    const ms = until - Date.now();
    const timer = setTimeout(() => {
      setUntil(null);
      void lockVault();
      toast.info("Cofre bloqueado por inatividade");
    }, Math.max(0, ms));
    return () => clearTimeout(timer);
  }, [until]);

  async function submit(pin: string) {
    setPending(true);
    const result = await unlockVault(pin);
    setPending(false);
    if (result.ok) {
      setUntil(result.until);
      setOpen(false);
      settle(true);
    } else {
      setError(result.message);
    }
  }

  return (
    <Ctx.Provider value={{ unlocked, ensureUnlocked, markLocked, touch, lock }}>
      {children}
      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) settle(false);
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader className="items-center text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-accent text-accent-foreground">
              <Lock className="size-6" />
            </span>
            <DialogTitle>Desbloquear cofre</DialogTitle>
            <DialogDescription>
              Digite seu PIN para ver e copiar senhas. O cofre bloqueia sozinho após{" "}
              {autoLockMinutes} min sem uso.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const pin = new FormData(e.currentTarget).get("pin");
              if (typeof pin === "string") void submit(pin);
            }}
            className="flex flex-col items-center gap-4 pt-2"
          >
            <PinField
              key={error ?? "vault-pin"}
              name="pin"
              label="Seu PIN"
              autoFocus
              errors={error ? [error] : undefined}
              onComplete={(input) => input.form?.requestSubmit()}
            />
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="size-3.5" />
              {pending ? "Conferindo…" : "Cada acesso a senha fica registrado na auditoria."}
            </p>
          </form>
        </DialogContent>
      </Dialog>
    </Ctx.Provider>
  );
}
