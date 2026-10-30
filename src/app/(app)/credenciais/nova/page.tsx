import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { listCategories, listClients } from "@/server/queries";
import { requireMaster } from "@/server/session";
import { CredentialForm } from "../credential-form";

export const metadata: Metadata = { title: "Nova credencial" };

export default async function NewCredentialPage({ searchParams }: PageProps<"/credenciais/nova">) {
  await requireMaster();
  const { cliente } = await searchParams;
  const [clients, categories] = await Promise.all([listClients(), listCategories()]);
  const presetClientId = typeof cliente === "string" ? cliente : undefined;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Nova credencial"
        description="Senha, recuperação e observações são cifradas antes de ir para o banco."
      />
      {clients.length === 0 ? (
        <p className="rounded-xl bg-muted px-4 py-3 text-sm">
          Cadastre um cliente antes.{" "}
          <Link href="/clientes/novo" className="font-medium text-primary hover:underline">
            Novo cliente
          </Link>
        </p>
      ) : (
        <CredentialForm
          clients={clients}
          categories={categories}
          presetClientId={presetClientId}
          returnTo={presetClientId ? "client" : undefined}
        />
      )}
    </div>
  );
}
