import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { SidebarNav } from "@/components/layout/sidebar-nav";
import type { Role } from "@/config/navigation";
import { VaultStatus } from "@/components/vault/vault-status";

export function SidebarContent({
  role,
  onNavigate,
}: {
  role: Role;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex h-16 items-center px-5">
        <Link href="/dashboard" onClick={onNavigate} aria-label="Segurança Web MKTCenter — início">
          <Logo />
        </Link>
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <SidebarNav role={role} onNavigate={onNavigate} />
      </div>
      <div className="border-t border-sidebar-border p-4">
        <VaultStatus />
      </div>
    </div>
  );
}

export function AppSidebar({ role }: { role: Role }) {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-sidebar-border lg:block">
      <SidebarContent role={role} />
    </aside>
  );
}
