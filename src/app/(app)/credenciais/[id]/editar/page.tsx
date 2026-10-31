import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/shared/page-header";
import { ProjectThemeStyle } from "@/components/projects/project-theme";
import { projectBySlug } from "@/config/featured";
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

  const themed = projectBySlug(String(safeBack((await searchParams).voltar)).split("/")[2]?.split("?")[0] ?? "");
  return (
    <div className="flex flex-col gap-5">
      {themed && <ProjectThemeStyle project={themed} />}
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
