import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Clock, FolderOpen, Globe, ImageIcon, Info, KeyRound, Mail, Pencil, Plus, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/dashboard/panel";
import { CredentialCard } from "@/components/vault/credential-card";
import { PasswordPolicyNotice } from "@/components/vault/password-policy-notice";
import { MediaKit } from "@/components/media/media-kit";
import { projectBySlug, TAB_GROUPS, type ProjectTab } from "@/config/featured";
import { createClient } from "@/lib/supabase/server";
import { listCredentials, type ClientRow, type CredentialRow } from "@/server/queries";
import { firstLogoUrl, listMediaKit } from "@/server/media-kit";
import { requireSession } from "@/server/session";
import type { CategoryGroup } from "@/lib/categories";
import { cn } from "@/lib/utils";

const TAB_META: Record<ProjectTab, { label: string; icon: typeof Globe; groups?: CategoryGroup[]; help?: string }> = {
  redes: {
    label: "Redes sociais",
    icon: Share2,
    groups: TAB_GROUPS.redes,
    help: "Instagram, Facebook, TikTok, YouTube e outras redes.",
  },
  site: {
    label: "Site",
    icon: Globe,
    groups: TAB_GROUPS.site,
    help: "Painel do site, hospedagem, domínio e afins.",
  },
  midia: { label: "Mídia kit", icon: ImageIcon, help: "Logos, mascotes, posts, vídeos e artes." },
  outros: { label: "Acessos ao Gmail", icon: Mail, groups: TAB_GROUPS.outros, help: "Contas de e-mail (Gmail) do projeto." },
  info: { label: "Informações", icon: Info },
  historico: { label: "Histórico", icon: Clock },
};

const ACTION_LABEL: Record<string, string> = {
  "client.created": "Projeto cadastrado",
  "client.updated": "Informações alteradas",
  "credential.created": "Acesso cadastrado",
  "credential.updated": "Acesso alterado",
  "credential.deleted": "Acesso excluído",
  "credential.reveal": "Senha vista",
  "credential.copy_secret": "Senha copiada",
  "credential.copy_username": "Usuário copiado",
  "media.uploaded": "Arquivos enviados ao mídia kit",
  "media.deleted": "Arquivo apagado do mídia kit",
};

export async function generateMetadata({ params }: PageProps<"/projetos/[slug]">): Promise<Metadata> {
  const project = projectBySlug((await params).slug);
  return { title: project?.title ?? "Projeto" };
}

export default async function ProjectPage({ params, searchParams }: PageProps<"/projetos/[slug]">) {
  const session = await requireSession();
  const project = projectBySlug((await params).slug);
  if (!project) notFound();

  const supabase = await createClient();
  const { data: client } = await supabase
    .from("clients")
    .select("id, name, company_name, document, contact_name, email, phone, whatsapp, address, notes, status, created_at")
    .eq("name", project.client)
    .maybeSingle<ClientRow>();
  if (!client) {
    return <EmptyState icon={FolderOpen} title="Você não tem acesso a este projeto" />;
  }

  const isMaster = session.role === "master";
  const tabs: ProjectTab[] = isMaster ? [...project.tabs, "historico"] : project.tabs;
  const { aba } = await searchParams;
  const tab = tabs.find((t) => t === aba) ?? tabs[0];
  const meta = TAB_META[tab];
  const base = `/projetos/${project.slug}`;
  const here = `${base}?aba=${tab}`;

  const credentials = meta.groups || tab === "historico" ? await listCredentials({ clientId: client.id }) : [];
  const shown = meta.groups ? credentials.filter((c) => meta.groups!.includes(c.category_group)) : [];
  const Icon = project.icon;
  const logo = await firstLogoUrl(client.id);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-3">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- link temporário do storage
          <img src={logo} alt={`Logo ${project.title}`} className="size-16 shrink-0 rounded-2xl bg-card object-contain p-1 ring-1 ring-foreground/[0.06]" />
        ) : (
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground">
            <Icon className="size-7" />
          </span>
        )}
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold">{project.title}</h1>
          <p className="truncate text-sm text-muted-foreground">{project.subtitle}</p>
        </div>
      </div>

      <nav aria-label="Seções do projeto" className="-mx-4 sm:mx-0">
        <ul className="no-scrollbar flex gap-2 overflow-x-auto px-4 sm:flex-wrap sm:px-0">
          {tabs.map((t) => {
            const TabIcon = TAB_META[t].icon;
            const active = t === tab;
            return (
              <li key={t} className="shrink-0">
                <Link
                  href={`${base}?aba=${t}`}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold ring-1 ring-foreground/[0.08] transition-colors",
                    active ? "bg-primary text-primary-foreground ring-primary" : "bg-card hover:bg-accent"
                  )}
                >
                  <TabIcon className="size-4" />
                  {TAB_META[t].label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {meta.help && <p className="-mt-2 text-sm text-muted-foreground">{meta.help}</p>}

      {meta.groups && (
        <section className="flex flex-col gap-3">
          <PasswordPolicyNotice compact />
          {project.notes?.[tab]?.map((note) => (
            <div
              key={note.title}
              role="note"
              className="flex items-start gap-3 rounded-2xl border border-primary/20 bg-accent px-4 py-3 text-accent-foreground"
            >
              <Info className="mt-0.5 size-5 shrink-0" />
              <div className="text-sm">
                <p className="font-semibold">{note.title}</p>
                <p className="mt-0.5 text-foreground/80">{note.text}</p>
              </div>
            </div>
          ))}
          {isMaster && (
            <Button asChild className="h-12 w-full text-base sm:w-fit">
              <Link
                href={`/credenciais/nova?cliente=${client.id}&aba=${tab}&voltar=${encodeURIComponent(here)}`}
              >
                <Plus /> Adicionar acesso
              </Link>
            </Button>
          )}
          {shown.length === 0 ? (
            <EmptyState
              icon={KeyRound}
              title="Nenhum acesso cadastrado aqui ainda"
              description={isMaster ? "Toque em “Adicionar acesso” para cadastrar." : undefined}
            />
          ) : (
            <ul className="grid gap-3 xl:grid-cols-2">
              {shown.map((c: CredentialRow) => (
                <CredentialCard key={c.id} credential={c} canEdit={isMaster} showClient={false} returnHref={here} />
              ))}
            </ul>
          )}
        </section>
      )}

      {tab === "midia" && <MediaKit clientId={client.id} items={await listMediaKit(client.id)} canEdit={isMaster} />}

      {tab === "info" && (
        <section className="flex flex-col gap-3">
          {isMaster && (
            <Button asChild variant="outline" className="h-11 w-full sm:w-fit">
              <Link href={`/clientes/${client.id}/editar?voltar=${encodeURIComponent(here)}`}>
                <Pencil /> Editar informações
              </Link>
            </Button>
          )}
          <dl className="grid gap-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/[0.06] sm:grid-cols-2 md:p-5">
            <InfoItem label="Responsável" value={client.contact_name} />
            <InfoItem label="Empresa" value={client.company_name} />
            <InfoItem label="E-mail" value={client.email} href={client.email ? `mailto:${client.email}` : undefined} />
            <InfoItem label="Telefone" value={client.phone} href={client.phone ? `tel:${client.phone}` : undefined} />
            <InfoItem
              label="WhatsApp"
              value={client.whatsapp}
              href={client.whatsapp ? `https://wa.me/${client.whatsapp.replace(/\D/g, "")}` : undefined}
            />
            <InfoItem label="Endereço" value={client.address} />
            <InfoItem label="Observações" value={client.notes} wide />
          </dl>
        </section>
      )}

      {tab === "historico" && <History clientId={client.id} credentialIds={credentials.map((c) => c.id)} />}
    </div>
  );
}

async function History({ clientId, credentialIds }: { clientId: string; credentialIds: string[] }) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("audit_logs")
    .select("id, action, actor_id, created_at")
    .in("entity_id", [clientId, ...credentialIds])
    .order("created_at", { ascending: false })
    .limit(100);
  const actors = [...new Set((data ?? []).map((l) => l.actor_id).filter(Boolean))] as string[];
  const { data: profiles } = actors.length
    ? await supabase.from("profiles").select("id, full_name").in("id", actors)
    : { data: [] };
  const name = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));

  if (!data?.length) return <EmptyState icon={Clock} title="Nada registrado ainda" />;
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

function InfoItem({ label, value, href, wide }: { label: string; value: string | null; href?: string; wide?: boolean }) {
  return (
    <div className={cn("min-w-0", wide && "sm:col-span-2")}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-base break-words whitespace-pre-line">
        {value ? (
          href ? (
            <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="text-primary underline underline-offset-4">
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
