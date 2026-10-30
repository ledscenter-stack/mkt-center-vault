import { Bell, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlobalSearch } from "@/components/layout/global-search";
import { MobileNav } from "@/components/layout/mobile-nav";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { LogoMark } from "@/components/brand/logo";
import type { Role } from "@/config/navigation";

export function Topbar({ role }: { role: Role }) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b bg-background/85 px-4 backdrop-blur-md sm:gap-3 sm:px-6">
      <MobileNav role={role} />
      <LogoMark className="size-7 lg:hidden" />
      <div className="flex flex-1 justify-center sm:justify-start">
        <GlobalSearch />
      </div>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" aria-label="Notificações" disabled>
          <Bell className="size-[18px]" />
        </Button>
        <ThemeToggle />
        {/* Sessão real chega na Fase 2 (Supabase Auth). */}
        <Button variant="outline" size="sm" className="ml-1 hidden sm:inline-flex" disabled>
          <LogIn /> Entrar
        </Button>
      </div>
    </header>
  );
}
