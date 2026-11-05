import Link from "next/link";
import { PageTitle } from "@/components/layout/page-title";
import { AccessibilityMenu, ThemeToggle } from "@/components/layout/theme-toggle";
import { UserMenu } from "@/components/layout/user-menu";
import { BrandMark } from "@/components/projects/brand-switch";
import type { Session } from "@/server/session";

export function Topbar({ session }: { session: Session | null }) {
  return (
    <header className="sticky top-0 z-20 border-b bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="flex h-14 items-center gap-2 px-3 sm:px-6 md:h-16 md:gap-3">
        {/* Celular/tablet: marca + título da tela, como em um app */}
        <Link href="/dashboard" aria-label="Início" className="shrink-0 rounded-full lg:hidden">
          <BrandMark className="size-8" />
        </Link>
        <div className="min-w-0 flex-1">
          <PageTitle />
        </div>

        <div className="flex items-center gap-0.5">
          <AccessibilityMenu />
          <ThemeToggle />
          {session && <UserMenu session={session} />}
        </div>
      </div>
    </header>
  );
}
