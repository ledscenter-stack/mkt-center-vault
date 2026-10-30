"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  MoreVertical,
  Pencil,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useVault } from "@/components/vault/vault-provider";
import { logUsernameCopy, revealSecret } from "@/server/vault-actions";
import { deleteCredential } from "@/server/record-actions";
import { GROUP_LABEL, type CategoryGroup } from "@/lib/categories";
import { cn } from "@/lib/utils";

export type CredentialView = {
  id: string;
  client_id: string;
  client_name: string;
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
  stale: boolean;
};

type Field = "secret" | "recovery" | "notes";

/** Copia e tenta limpar a área de transferência depois (sem garantia: o sistema pode guardar cópias). */
async function copyWithAutoClear(value: string, seconds: number) {
  await navigator.clipboard.writeText(value);
  setTimeout(async () => {
    try {
      if ((await navigator.clipboard.readText()) === value) await navigator.clipboard.writeText("");
    } catch {
      // Sem permissão de leitura: não dá para conferir; não sobrescrevemos o que a pessoa copiou depois.
    }
  }, seconds * 1000);
}

export function CredentialCard({
  credential: c,
  canEdit,
  showClient = true,
  returnHref,
}: {
  credential: CredentialView;
  canEdit: boolean;
  showClient?: boolean;
  /** Para onde voltar depois de editar. */
  returnHref?: string;
}) {
  const vault = useVault();
  const [revealed, setRevealed] = useState<Partial<Record<Field, string>>>({});
  const [copied, setCopied] = useState<string | null>(null);
  const [pending, start] = useTransition();
  // Revelar/copiar NÃO usa transição: o diálogo de PIN precisa aparecer enquanto a ação espera.
  const [busy, setBusy] = useState(false);
  const run = (task: () => Promise<void>) => {
    setBusy(true);
    task().finally(() => setBusy(false));
  };
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  // Ao bloquear o cofre, tudo que estava visível some.
  const visible = vault.unlocked ? revealed : {};

  async function fetchSecret(field: Field, purpose: "reveal" | "copy") {
    if (!(await vault.ensureUnlocked())) return null;
    let result = await revealSecret(c.id, field, purpose);
    if (!result.ok && result.locked) {
      vault.markLocked();
      if (!(await vault.ensureUnlocked())) return null;
      result = await revealSecret(c.id, field, purpose);
    }
    if (!result.ok) {
      toast.error(result.message);
      return null;
    }
    vault.touch();
    return result;
  }

  const reveal = (field: Field) =>
    run(async () => {
      if (visible[field] !== undefined) {
        setRevealed((r) => ({ ...r, [field]: undefined }));
        return;
      }
      const result = await fetchSecret(field, "reveal");
      if (!result) return;
      setRevealed((r) => ({ ...r, [field]: result.value }));
      timers.current.push(
        window.setTimeout(() => setRevealed((r) => ({ ...r, [field]: undefined })), result.hideAfterSeconds * 1000)
      );
    });

  const copySecret = (field: Field) =>
    run(async () => {
      const result = await fetchSecret(field, "copy");
      if (!result) return;
      await copyWithAutoClear(result.value, result.clearClipboardAfterSeconds);
      flash(field);
      toast.success(`Copiado. A área de transferência será limpa em ${result.clearClipboardAfterSeconds}s.`);
    });

  const copyPlain = (key: string, value: string) =>
    run(async () => {
      await navigator.clipboard.writeText(value);
      flash(key);
      if (key === "username") void logUsernameCopy(c.id);
    });

  function flash(key: string) {
    setCopied(key);
    timers.current.push(window.setTimeout(() => setCopied(null), 1500));
  }

  return (
    <li className="min-w-0 rounded-2xl bg-card p-4 ring-1 ring-foreground/[0.06]">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
          <KeyRound className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="truncate font-semibold">{c.service_name}</span>
            {c.status === "inactive" && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">Inativa</span>
            )}
            {c.stale && (
              <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[11px] font-medium text-warning">
                Revisar senha
              </span>
            )}
          </div>
          <div className="truncate text-xs text-muted-foreground">
            {showClient && <>{c.client_name} · </>}
            {GROUP_LABEL[c.category_group]} · {c.category_name}
          </div>
        </div>
        {canEdit && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="-mt-1 -mr-2 size-10" aria-label="Mais ações">
                <MoreVertical className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild>
                <Link href={`/credenciais/${c.id}/editar${returnHref ? `?voltar=${encodeURIComponent(returnHref)}` : ""}`}>
                  <Pencil /> Editar
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                onSelect={() =>
                  start(async () => {
                    if (!confirm(`Excluir a credencial "${c.service_name}"? Esta ação não pode ser desfeita.`)) return;
                    const r = await deleteCredential(c.id);
                    if (r.ok) toast.success("Credencial excluída");
                    else toast.error(r.message ?? "Falha ao excluir");
                  })
                }
              >
                <Trash2 /> Excluir
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      <dl className="mt-3 flex flex-col gap-1.5">
        {c.access_url && (
          <Row label="Endereço">
            <span className="truncate">{c.access_url.replace(/^https?:\/\//, "")}</span>
            <IconButton label="Abrir endereço" asLink={c.access_url} icon={ExternalLink} />
          </Row>
        )}
        {c.username && (
          <Row label="Usuário">
            <span className="truncate">{c.username}</span>
            <IconButton
              label="Copiar usuário"
              icon={copied === "username" ? Check : Copy}
              onClick={() => copyPlain("username", c.username!)}
            />
          </Row>
        )}
        {c.login_email && (
          <Row label="E-mail">
            <span className="truncate">{c.login_email}</span>
            <IconButton
              label="Copiar e-mail"
              icon={copied === "email" ? Check : Copy}
              onClick={() => copyPlain("email", c.login_email!)}
            />
          </Row>
        )}
        {c.has_secret && (
          <SecretRow
            label="Senha"
            value={visible.secret}
            copied={copied === "secret"}
            disabled={busy || pending}
            onReveal={() => reveal("secret")}
            onCopy={() => copySecret("secret")}
          />
        )}
        {c.has_recovery && (
          <SecretRow
            label="Recuperação"
            value={visible.recovery}
            copied={copied === "recovery"}
            disabled={busy || pending}
            onReveal={() => reveal("recovery")}
            onCopy={() => copySecret("recovery")}
          />
        )}
        {c.has_notes && (
          <SecretRow
            label="Observações"
            value={visible.notes}
            copied={copied === "notes"}
            disabled={busy || pending}
            onReveal={() => reveal("notes")}
            onCopy={() => copySecret("notes")}
          />
        )}
      </dl>
    </li>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-10 items-center gap-2 rounded-xl bg-muted/50 pl-3">
      <dt className="w-24 shrink-0 text-xs text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 flex-1 items-center justify-between gap-1 text-sm [&>span]:min-w-0">{children}</dd>
    </div>
  );
}

function SecretRow({
  label,
  value,
  copied,
  disabled,
  onReveal,
  onCopy,
}: {
  label: string;
  value?: string;
  copied: boolean;
  disabled: boolean;
  onReveal: () => void;
  onCopy: () => void;
}) {
  return (
    <Row label={label}>
      <span className={cn("min-w-0 flex-1 truncate font-mono", value === undefined && "tracking-[0.2em] text-muted-foreground")}>
        {value ?? "••••••••"}
      </span>
      <span className="flex shrink-0">
        <IconButton
          label={value === undefined ? `Revelar ${label.toLowerCase()}` : `Ocultar ${label.toLowerCase()}`}
          icon={value === undefined ? Eye : EyeOff}
          onClick={onReveal}
          disabled={disabled}
        />
        <IconButton label={`Copiar ${label.toLowerCase()}`} icon={copied ? Check : Copy} onClick={onCopy} disabled={disabled} />
      </span>
    </Row>
  );
}

function IconButton({
  label,
  icon: Icon,
  onClick,
  asLink,
  disabled,
}: {
  label: string;
  icon: typeof Eye;
  onClick?: () => void;
  asLink?: string;
  disabled?: boolean;
}) {
  if (asLink) {
    return (
      <Button asChild variant="ghost" size="icon" className="size-10 shrink-0" aria-label={label} title={label}>
        <a href={asLink} target="_blank" rel="noopener noreferrer">
          <Icon className="size-4" />
        </a>
      </Button>
    );
  }
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="size-10 shrink-0"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
    >
      <Icon className="size-4" />
    </Button>
  );
}
