import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Clock, KeyRound, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/dashboard/panel";
import { CredentialCard } from "@/components/vault/credential-card";
import { PasswordPolicyNotice } from "@/components/vault/password-policy-notice";
import { createClient } from "@/lib/supabase/server";
import { getClient, listCredentials, type CredentialRow } from "@/server/queries";
import { requireSession } from "@/server/session";
import type { CategoryGroup } from "@/lib/categories";
import { cn } from "@/lib/utils";
import { DeleteClientButton } from "./delete-client-button";

export const metadata: Metadata = { title: "Cliente" };

const TABS: { id: string; label: string; group?: CategoryGroup | "app"; phase?: number }[] = [
  { id: "visao", label: "Visão geral" },
  { id: "credenciais", label: "Todas as credenciais" },
  { id: "redes", label: "Redes sociais", group: "social" },
  { id: "sites", label: "Sites", group: "site" },
  { id: "hospedagens", label: "Hospedagens", group: "hosting" },
  { id: "dominios", label: "Domínios", group: "domain" },
  { id: "github", label: "GitHub", group: "development" },
  { id: "apps", label: "Aplicativos e sistemas", group: "other" },
  { id: "pagamentos", label: "Pagamentos", phase: 6 },
  { id: "projetos", label: "Projetos", phase: 5 },
  { id: "historico", label: "Histórico" },
];

const ACTION_LABEL: Record<string, string> = {
  "client.created": "Cliente cadastrado",
  "client.updated": "Cliente alterado",
  "credential.created": "Credencial criada",
  "credential.updated": "Credencial alterada",
  "credential.deleted": "Credencial excluída",
  "credential.reveal": "Senha revelada",
  "credential.copy_secret": "Senha copiada",
  "credential.copy_username": "Usuário copiado",
};

export default async function ClientPage({ params, searchParams }: PageProps<"/clientes/[id]">) {
  const session = await requireSession();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const client = await getClient(id);
  if (!client) notFound();

  const { aba } = await searchParams;
  const tab = TABS.find((t) => t.id === aba) ?? TABS[0];
  const isMaster = session.role === "master";
  const credentials = await listCredentials({ clientId: id });

  const shown =
    tab.id === "credenciais" || tab.id === "visao"
      ? credentials
      : tab.group
        ? credentials.filter((c) => c.category_group === tab.group)
        : [];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start gap-3">
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-primary font-heading text-2xl font-bold text-primary-foreground">
          {client.name.slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-bold">{client.name}</h1>
          <p className="truncate text-sm text-muted-foreground">
            {[client.company_name, client.contact_name].filter(Boolean).join(" · ") || "Sem empresa ou responsável"}
          </p>
        </div>
        {isMaster && (
          <div className="flex gap-2">
            <Button asChild variant="outline" className="h-10">
              <Link href={`/clientes/${id}/editar`}>
                <Pencil /> Editar
              </Link>
            </Button>
            <DeleteClientButton clientId={id} name={client.name} />
          </div>
        )}
      </div>

      <nav aria-label="Seções do cliente" className="-mx-4 sm:mx-0">
        <ul className="no-scrollbar flex gap-1.5 overflow-x-auto px-4 sm:flex-wrap sm:px-0">
          {TABS.map((t) => (
            <li key={t.id} className="shrink-0">
              <Link
                href={`/clientes/${id}?aba=${t.id}`}
                aria-current={t.id === tab.id ? "page" : undefined}
                className={cn(
                  "flex h-9 items-center rounded-full px-3.5 text-sm font-medium ring-1 ring-foreground/[0.08] transition-colors",
                  t.id === tab.id ? "bg-primary text-primary-foreground ring-primary" : "bg-card hover:bg-accent"
                )}
              >
                {t.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {tab.id === "visao" && (
        <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <dl className="grid h-fit gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/[0.06] sm:grid-cols-2 md:p-5">
            <Info label="Status" value={client.status === "active" ? "Ativo" : "Inativo"} />
            <Info label="CPF/CNPJ" value={formatDocument(client.document)} />
            <Info label="E-mail" value={client.email} href={client.email ? `mailto:${client.email}` : undefined} />
            <Info label="Telefone" value={client.phone} href={client.phone ? `tel:${client.phone}` : undefined} />
            <Info
              label="WhatsApp"
              value={client.whatsapp}
              href={client.whatsapp ? `https://wa.me/${client.whatsapp.replace(/\D/g, "")}` : undefined}
            />
            <Info label="Cadastro" value={new Date(client.created_at).toLocaleDateString("pt-BR")} />
            <Info label="Endereço" value={client.address} wide />
            <Info label="Observações" value={client.notes} wide />
          </dl>
          <CredentialSection
            title={`Credenciais (${credentials.length})`}
            items={shown}
            isMaster={isMaster}
            clientId={id}
          />
        </section>
      )}

      {tab.id !== "visao" && (tab.group || tab.id === "credenciais") && (
        <CredentialSection title={tab.label} items={shown} isMaster={isMaster} clientId={id} />
      )}

      {tab.phase && (
        <EmptyState
          icon={Clock}
          title={`${tab.label}: chega na Fase ${tab.phase}`}
          description="Este módulo ainda não foi entregue. Nada aqui é simulado."
        />
      )}

      {tab.id === "historico" && <History clientId={id} credentialIds={credentials.map((c) => c.id)} isMaster={isMaster} />}
    </div>
  );
}

function CredentialSection({
  title,
  items,
  isMaster,
  clientId,
}: {
  title: string;
  items: CredentialRow[];
  isMaster: boolean;
  clientId: string;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {isMaster && (
          <Button asChild size="sm" className="h-9">
            <Link href={`/credenciais/nova?cliente=${clientId}`}>
              <Plus /> Nova credencial
            </Link>
          </Button>
        )}
      </div>
      <PasswordPolicyNotice compact />
      {items.length === 0 ? (
        <EmptyState icon={KeyRound} title="Nenhuma credencial aqui" />
      ) : (
        <ul className="grid gap-3 xl:grid-cols-2">
          {items.map((c) => (
            <CredentialCard key={c.id} credential={c} canEdit={isMaster} showClient={false} />
          ))}
        </ul>
      )}
    </section>
  );
}

async function History({ clientId, credentialIds, isMaster }: { clientId: string; credentialIds: string[]; isMaster: boolean }) {
  if (!isMaster) {
    return <EmptyState icon={Clock} title="Histórico disponível apenas para administradores mestres" />;
  }
  const supabase = await createClient();
  const { data } = await supabase
    .from("audit_logs")
    .select("id, action, actor_id, created_at, metadata")
    .in("entity_id", [clientId, ...credentialIds])
    .order("created_at", { ascending: false })
    .limit(100);
  const actors = [...new Set((data ?? []).map((l) => l.actor_id).filter(Boolean))] as string[];
  const { data: profiles } = actors.length
    ? await supabase.from("profiles").select("id, full_name").in("id", actors)
    : { data: [] };
  const name = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));

  if (!data?.length) return <EmptyState icon={Clock} title="Sem atividades registradas" />;
  return (
    <ul className="flex flex-col divide-y rounded-2xl bg-card px-4 ring-1 ring-foreground/[0.06]">
      {data.map((l) => (
        <li key={l.id} className="flex items-center justify-between gap-3 py-3 text-sm">
          <span className="min-w-0">
            <span className="block truncate font-medium">{ACTION_LABEL[l.action] ?? l.action}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {(l.actor_id && name.get(l.actor_id)) || "Sistema"}
            </span>
          </span>
          <time className="shrink-0 text-xs text-muted-foreground">
            {new Date(l.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}
          </time>
        </li>
      ))}
    </ul>
  );
}

function Info({ label, value, href, wide }: { label: string; value: string | null; href?: string; wide?: boolean }) {
  return (
    <div className={cn("min-w-0", wide && "sm:col-span-2")}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm break-words whitespace-pre-line">
        {value ? (
          href ? (
            <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="text-primary hover:underline">
              {value}
            </a>
          ) : (
            value
          )
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </dd>
    </div>
  );
}

function formatDocument(doc: string | null) {
  if (!doc) return null;
  if (doc.length === 11) return doc.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  return doc.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
}
