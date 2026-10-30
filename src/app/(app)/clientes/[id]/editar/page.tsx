import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/shared/page-header";
import { getClient } from "@/server/queries";
import { requireMaster } from "@/server/session";
import { ClientForm } from "../../client-form";

export const metadata: Metadata = { title: "Editar cliente" };

export default async function EditClientPage({ params }: PageProps<"/clientes/[id]/editar">) {
  await requireMaster();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const client = await getClient(id);
  if (!client) notFound();

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={`Editar ${client.name}`} />
      <ClientForm client={client} />
    </div>
  );
}
