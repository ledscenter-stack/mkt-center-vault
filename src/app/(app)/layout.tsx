import { AppSidebar } from "@/components/layout/app-sidebar";
import { Topbar } from "@/components/layout/topbar";
import type { Role } from "@/config/navigation";

export default function AppLayout({ children }: LayoutProps<"/">) {
  // Fase 2: o papel virá da sessão (Supabase Auth + organization_members).
  // Até lá a navegação completa é exibida, sem nenhum dado sensível.
  const role: Role = "master";

  return (
    <div className="min-h-dvh">
      <AppSidebar role={role} />
      <div className="lg:pl-64">
        <Topbar role={role} />
        <main className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
