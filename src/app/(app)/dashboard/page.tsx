import type { Metadata } from "next";
import { Database } from "lucide-react";
import { FeaturedProjects } from "@/components/dashboard/featured-projects";
import { PasswordPolicyNotice } from "@/components/vault/password-policy-notice";
import { isSupabaseConfigured } from "@/lib/env";
import { requireSession } from "@/server/session";

export const metadata: Metadata = { title: "Início" };

export default async function DashboardPage() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-primary/20 bg-accent px-4 py-3 text-sm text-accent-foreground">
        <Database className="mt-0.5 size-4 shrink-0" />
        Banco de dados ainda não conectado.
      </div>
    );
  }
  const session = await requireSession();
  const firstName = session.fullName.split(" ")[0];

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-bold sm:text-[1.75rem]">Olá, {firstName}!</h1>
        <p className="mt-1 text-base text-muted-foreground">Escolha um projeto para ver os acessos e o mídia kit.</p>
      </div>
      <PasswordPolicyNotice />
      <FeaturedProjects />
    </div>
  );
}
