import { AppSidebar } from "@/components/layout/app-sidebar";
import { BottomNav } from "@/components/layout/bottom-nav";
import { Topbar } from "@/components/layout/topbar";
import { VaultProvider } from "@/components/vault/vault-provider";
import { isSupabaseConfigured } from "@/lib/env";
import { requireSession, type Session } from "@/server/session";
import { getVaultSettings, vaultUnlockedUntil } from "@/server/vault";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  // Com o Supabase configurado, toda a área exige sessão + filiação ativa.
  // Sem ele (antes da instalação) a casca aparece vazia, sem nenhum dado.
  const session: Session | null = isSupabaseConfigured() ? await requireSession() : null;
  const role = session?.role ?? "master";
  const [until, settings] = session
    ? await Promise.all([vaultUnlockedUntil(session), getVaultSettings()])
    : [null, { autoLockMinutes: 10 }];

  return (
    <VaultProvider initialUntil={until} autoLockMinutes={settings.autoLockMinutes}>
      <div className="min-h-dvh">
        {/* Desktop/notebook: menu lateral fixo. Celular/tablet: abas inferiores. */}
        <AppSidebar role={role} />
        <div className="lg:pl-64">
          <Topbar session={session} />
          <main className="mx-auto w-full max-w-[1440px] px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+6rem)] sm:px-6 md:pt-6 lg:py-8">
            {children}
          </main>
        </div>
        <BottomNav role={role} />
      </div>
    </VaultProvider>
  );
}
