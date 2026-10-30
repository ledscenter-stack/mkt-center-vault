import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/dashboard/panel";
import { PageHeader } from "@/components/shared/page-header";
import { ModulePending } from "@/components/layout/module-pending";
import { CredentialCard } from "@/components/vault/credential-card";
import { PasswordPolicyNotice } from "@/components/vault/password-policy-notice";
import { GROUP_LABEL, GROUP_ORDER } from "@/lib/categories";
import { isSupabaseConfigured } from "@/lib/env";
import { listClients, listCredentials } from "@/server/queries";
import { requireSession } from "@/server/session";

export const metadata: Metadata = { title: "Credenciais" };

export default async function CredentialsPage({ searchParams }: PageProps<"/credenciais">) {
  if (!isSupabaseConfigured()) {
    return <ModulePending href="/credenciais" summary="Cofre de credenciais." />;
  }
  const session = await requireSession();
  const params = await searchParams;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const filter = { clientId: str(params.cliente), group: str(params.categoria), search: str(params.q) };

  const [credentials, clients] = await Promise.all([
    listCredentials({
      clientId: /^[0-9a-f-]{36}$/.test(filter.clientId) ? filter.clientId : undefined,
      group: filter.group || undefined,
      search: filter.search || undefined,
    }),
    listClients(),
  ]);
  const isMaster = session.role === "master";

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Credenciais"
        description={`${credentials.length} credencial(is). Senhas só aparecem com o cofre desbloqueado.`}
        action={
          isMaster && (
            <Button asChild className="h-11">
              <Link href="/credenciais/nova">
                <Plus /> Nova credencial
              </Link>
            </Button>
          )
        }
      />

      <PasswordPolicyNotice />

      <form className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_200px_200px_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            name="q"
            type="search"
            defaultValue={filter.search}
            placeholder="Serviço, usuário, e-mail ou endereço"
            className="h-11 rounded-xl pl-9 text-base md:text-sm"
          />
        </div>
        <select name="cliente" defaultValue={filter.clientId} className="h-11 rounded-xl border border-input bg-card px-3 text-base md:text-sm" aria-label="Cliente">
          <option value="">Todos os clientes</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select name="categoria" defaultValue={filter.group} className="h-11 rounded-xl border border-input bg-card px-3 text-base md:text-sm" aria-label="Categoria">
          <option value="">Todas as categorias</option>
          {GROUP_ORDER.map((g) => (
            <option key={g} value={g}>
              {GROUP_LABEL[g]}
            </option>
          ))}
        </select>
        <Button type="submit" variant="secondary" className="h-11">
          Filtrar
        </Button>
      </form>

      {credentials.length === 0 ? (
        <EmptyState
          icon={KeyRound}
          title={filter.search || filter.clientId || filter.group ? "Nada encontrado com estes filtros" : "Nenhuma credencial cadastrada"}
          description={isMaster && clients.length === 0 ? "Cadastre um cliente primeiro." : undefined}
        />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
          {credentials.map((c) => (
            <CredentialCard
              key={c.id}
              credential={c}
              canEdit={isMaster}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
