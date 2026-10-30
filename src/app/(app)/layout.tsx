import { AppSidebar } from "@/components/layout/app-sidebar";
import { BottomNav } from "@/components/layout/bottom-nav";
import { Topbar } from "@/components/layout/topbar";
import type { Role } from "@/config/navigation";

export default function AppLayout({ children }: LayoutProps<"/">) {
  // Fase 2: o papel virá da sessão (Supabase Auth + organization_members).
  // Até lá a navegação completa é exibida, sem nenhum dado sensível.
  const role: Role = "master";

  return (
    <div className="min-h-dvh">
      {/* Desktop/notebook: menu lateral fixo. Celular/tablet: abas inferiores. */}
      <AppSidebar role={role} />
      <div className="lg:pl-64">
        <Topbar />
        <main className="mx-auto w-full max-w-[1440px] px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+6rem)] sm:px-6 md:pt-6 lg:py-8">
          {children}
        </main>
      </div>
      <BottomNav role={role} />
    </div>
  );
}
