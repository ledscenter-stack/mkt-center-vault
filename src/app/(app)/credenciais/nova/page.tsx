import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { ProjectThemeStyle } from "@/components/projects/project-theme";
import { projectBySlug } from "@/config/featured";
import { TAB_GROUPS, type ProjectTab } from "@/config/featured";
import { listCategories, listClients } from "@/server/queries";
import { requireMaster } from "@/server/session";
import { CredentialForm } from "../credential-form";

export const metadata: Metadata = { title: "Adicionar acesso" };

const safeBack = (v: unknown) =>
  typeof v === "string" && /^\/projetos\/[a-z0-9-]+(\?aba=[a-z]+)?$/.test(v) ? v : "/dashboard";

export default async function NewCredentialPage({ searchParams }: PageProps<"/credenciais/nova">) {
  await requireMaster();
  const { cliente, aba, voltar } = await searchParams;
  const [clients, categories] = await Promise.all([listClients(), listCategories()]);
  const groups = typeof aba === "string" ? TAB_GROUPS[aba as ProjectTab] : undefined;

  const themed = projectBySlug(String(safeBack(voltar)).split("/")[2]?.split("?")[0] ?? "");
  return (
    <div className="flex flex-col gap-5">
      {themed && <ProjectThemeStyle project={themed} />}
      <PageHeader
        title="Adicionar acesso"
        description="A senha, o código de recuperação e as observações ficam guardados com proteção."
      />
      <CredentialForm
        clients={clients}
        categories={categories}
        presetClientId={typeof cliente === "string" ? cliente : undefined}
        allowedGroups={groups}
        back={safeBack(voltar)}
      />
    </div>
  );
}
