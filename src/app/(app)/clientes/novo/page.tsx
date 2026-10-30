import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { requireMaster } from "@/server/session";
import { ClientForm } from "../client-form";

export const metadata: Metadata = { title: "Novo cliente" };

export default async function NewClientPage() {
  await requireMaster();
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Novo cliente" description="Só o nome é obrigatório; o resto pode ser completado depois." />
      <ClientForm />
    </div>
  );
}
