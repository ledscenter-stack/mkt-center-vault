import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Plus, Search, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/dashboard/panel";
import { PageHeader } from "@/components/shared/page-header";
import { ModulePending } from "@/components/layout/module-pending";
import { isSupabaseConfigured } from "@/lib/env";
import { listClients } from "@/server/queries";
import { requireSession } from "@/server/session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Clientes" };

export default async function ClientsPage({ searchParams }: PageProps<"/clientes">) {
  if (!isSupabaseConfigured()) {
    return <ModulePending href="/clientes" summary="Cadastro de clientes." />;
  }
  const session = await requireSession();
  const { q } = await searchParams;
  const search = typeof q === "string" ? q : "";
  const clients = await listClients(search);
  const isMaster = session.role === "master";

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Clientes"
        description={`${clients.length} cliente(s)${isMaster ? "" : " liberados para você"}`}
        action={
          isMaster && (
            <Button asChild className="h-11">
              <Link href="/clientes/novo">
                <Plus /> Novo cliente
              </Link>
            </Button>
          )
        }
      />

      <form role="search" className="relative max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          name="q"
          type="search"
          defaultValue={search}
          placeholder="Buscar por nome ou empresa"
          className="h-11 rounded-xl pl-9 text-base md:text-sm"
        />
      </form>

      {clients.length === 0 ? (
        <EmptyState
          icon={UsersRound}
          title={search ? "Nenhum cliente encontrado" : "Nenhum cliente cadastrado"}
          description={isMaster ? "Cadastre o primeiro cliente para começar a organizar o cofre." : undefined}
        />
      ) : (
        <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {clients.map((c) => (
            <li key={c.id}>
              <Link
                href={`/clientes/${c.id}`}
                className="flex items-center gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/[0.06] transition active:scale-[0.99] hover:bg-accent/50"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 font-heading text-lg font-bold text-primary">
                  {c.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{c.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {c.company_name ?? c.contact_name ?? c.email ?? "—"}
                  </span>
                </span>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[11px] font-medium",
                    c.status === "active" ? "bg-success-soft text-success" : "bg-muted text-muted-foreground"
                  )}
                >
                  {c.status === "active" ? "Ativo" : "Inativo"}
                </span>
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
