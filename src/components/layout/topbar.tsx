import Link from "next/link";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlobalSearch } from "@/components/layout/global-search";
import { MobileSearch } from "@/components/layout/mobile-search";
import { PageTitle } from "@/components/layout/page-title";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UserMenu } from "@/components/layout/user-menu";
import { LogoMark } from "@/components/brand/logo";
import type { Session } from "@/server/session";

export function Topbar({ session }: { session: Session | null }) {
  return (
    <header className="sticky top-0 z-20 border-b bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="flex h-14 items-center gap-2 px-3 sm:px-6 md:h-16 md:gap-3">
        {/* Celular/tablet: marca + título da tela, como em um app */}
        <Link href="/dashboard" aria-label="Início" className="shrink-0 lg:hidden">
          <LogoMark className="size-8" />
        </Link>
        <div className="min-w-0 flex-1 md:hidden">
          <PageTitle />
        </div>

        <div className="hidden flex-1 md:flex">
          <GlobalSearch />
        </div>

        <div className="flex items-center gap-0.5">
          <MobileSearch />
          <Button variant="ghost" size="icon" className="size-10" aria-label="Notificações" disabled>
            <Bell className="size-5 md:size-[18px]" />
          </Button>
          <ThemeToggle />
          {session && <UserMenu session={session} />}
        </div>
      </div>
    </header>
  );
}
