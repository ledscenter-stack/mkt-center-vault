import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/shared/page-header";
import { getCredential, listCategories, listClients } from "@/server/queries";
import { requireMaster } from "@/server/session";
import { CredentialForm } from "../../credential-form";

export const metadata: Metadata = { title: "Editar acesso" };

const safeBack = (v: unknown) =>
  typeof v === "string" && /^\/projetos\/[a-z0-9-]+(\?aba=[a-z]+)?$/.test(v) ? v : "/dashboard";

export default async function EditCredentialPage({ params, searchParams }: PageProps<"/credenciais/[id]/editar">) {
  await requireMaster();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [credential, clients, categories] = await Promise.all([getCredential(id), listClients(), listCategories()]);
  if (!credential) notFound();

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={`Editar ${credential.service_name}`} description={credential.client_name} />
      <CredentialForm
        clients={clients}
        categories={categories}
        credential={credential}
        back={safeBack((await searchParams).voltar)}
      />
    </div>
  );
}
