import { AppSidebar } from "@/components/layout/app-sidebar";
import { BottomNav } from "@/components/layout/bottom-nav";
import { Topbar } from "@/components/layout/topbar";
import { isSupabaseConfigured } from "@/lib/env";
import { requireSession, type Session } from "@/server/session";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  // Com o Supabase configurado, toda a área exige sessão + filiação ativa.
  // Sem ele (antes da instalação) a casca aparece vazia, sem nenhum dado.
  const session: Session | null = isSupabaseConfigured() ? await requireSession() : null;
  const role = session?.role ?? "master";

  return (
    <div className="min-h-dvh">
        <a
          href="#conteudo"
          className="sr-only z-50 rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Pular para o conteúdo
        </a>
        {/* Desktop/notebook: menu lateral fixo. Celular/tablet: abas inferiores. */}
        <AppSidebar role={role} />
        <div className="lg:pl-64">
          <Topbar session={session} />
          <main id="conteudo" tabIndex={-1} className="mx-auto outline-none w-full max-w-[1440px] px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+6rem)] sm:px-6 md:pt-6 lg:py-8">
            {children}
          </main>
        </div>
        <BottomNav role={role} />
    </div>
  );
}
