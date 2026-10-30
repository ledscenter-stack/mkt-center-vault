import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { SetupForm } from "./setup-form";

export const metadata: Metadata = { title: "Primeiro acesso" };

export default async function FirstAccessPage() {
  if (!isSupabaseConfigured() || !process.env.SUPABASE_SECRET_KEY) {
    return <Notice title="Configuração pendente" text="O banco de dados ainda não foi conectado." />;
  }

  const { count } = await createAdminClient()
    .from("organizations")
    .select("id", { count: "exact", head: true });

  if ((count ?? 0) > 0) {
    return (
      <Notice
        title="Sistema já instalado"
        text="Os demais administradores entram por convite de um administrador mestre."
      />
    );
  }

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Primeiro acesso</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Cria a organização e o primeiro dos três administradores mestres. Esta tela é
          desativada depois da instalação.
        </p>
      </div>
      <SetupForm />
    </>
  );
}

function Notice({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-accent text-accent-foreground">
        <ShieldCheck className="size-6" />
      </span>
      <h1 className="text-xl font-bold">{title}</h1>
      <p className="text-sm text-muted-foreground">{text}</p>
      <Link href="/login" className="mt-2 text-sm font-medium text-primary hover:underline">
        Ir para o login
      </Link>
    </div>
  );
}
