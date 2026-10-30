"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Grid2x2, KeyRound, LayoutDashboard, UsersRound, Wallet } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { navigationFor, type Role } from "@/config/navigation";
import { cn } from "@/lib/utils";

const tabs = [
  { title: "Início", href: "/dashboard", icon: LayoutDashboard },
  { title: "Clientes", href: "/clientes", icon: UsersRound },
  { title: "Cofre", href: "/credenciais", icon: KeyRound },
  { title: "Financeiro", href: "/financeiro", icon: Wallet },
];

const isUnder = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

/** Barra de abas inferior (celular e tablet), no padrão de aplicativo. */
export function BottomNav({ role }: { role: Role }) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const inTabs = tabs.some((t) => isUnder(pathname, t.href));

  return (
    <>
      <nav
        aria-label="Navegação rápida"
        className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <ul className="mx-auto grid h-16 max-w-xl grid-cols-5">
          {tabs.map((tab) => {
            const active = isUnder(pathname, tab.href);
            const Icon = tab.icon;
            return (
              <li key={tab.href}>
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors active:scale-95",
                    active && "text-primary"
                  )}
                >
                  <span
                    className={cn(
                      "grid h-7 w-12 place-items-center rounded-full transition-colors",
                      active && "bg-accent"
                    )}
                  >
                    <Icon className="size-[20px]" strokeWidth={active ? 2.25 : 1.75} />
                  </span>
                  {tab.title}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-haspopup="dialog"
              className={cn(
                "flex h-full w-full flex-col items-center justify-center gap-1 text-[11px] font-medium text-muted-foreground active:scale-95",
                !inTabs && "text-primary"
              )}
            >
              <span
                className={cn(
                  "grid h-7 w-12 place-items-center rounded-full",
                  !inTabs && "bg-accent"
                )}
              >
                <Grid2x2 className="size-[20px]" strokeWidth={!inTabs ? 2.25 : 1.75} />
              </span>
              Mais
            </button>
          </li>
        </ul>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent
          side="bottom"
          className="max-h-[85dvh] gap-0 overflow-y-auto rounded-t-3xl px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]"
          showCloseButton={false}
        >
          <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-border" aria-hidden />
          <SheetTitle className="sr-only">Todos os módulos</SheetTitle>
          <div className="flex flex-col gap-5">
            {navigationFor(role).map((section) => (
              <div key={section.label}>
                <div className="px-1 pb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  {section.label}
                </div>
                <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    const active =
                      item.href === "/financeiro"
                        ? pathname === item.href
                        : isUnder(pathname, item.href);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={() => setMoreOpen(false)}
                          className="flex flex-col items-center gap-1.5 rounded-2xl p-2 text-center active:scale-95 active:bg-muted"
                        >
                          <span
                            className={cn(
                              "grid size-12 place-items-center rounded-2xl bg-muted text-foreground",
                              active && "bg-primary text-primary-foreground"
                            )}
                          >
                            <Icon className="size-[22px]" />
                          </span>
                          <span className="line-clamp-2 text-[11px] leading-tight font-medium">
                            {item.title}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
