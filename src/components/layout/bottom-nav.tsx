"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Grid2x2 } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { navigation, navigationFor, type Role } from "@/config/navigation";
import { cn } from "@/lib/utils";

const isUnder = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/** Barra de abas inferior (celular/tablet): Início + os projetos; o resto fica em "Mais". */
export function BottomNav({ role }: { role: Role }) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const tabs = [...navigation[0].items, ...navigation[1].items];
  const extra = navigationFor(role).filter((s) => s.label === "Administração");
  const inTabs = tabs.some((t) => isUnder(pathname, t.href));

  return (
    <>
      <nav
        aria-label="Navegação"
        className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <ul className={cn("mx-auto grid h-16 max-w-xl", extra.length ? "grid-cols-5" : "grid-cols-4")}>
          {tabs.map((tab) => {
            const active = isUnder(pathname, tab.href);
            const Icon = tab.icon;
            return (
              <li key={tab.href}>
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-full flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium text-muted-foreground transition-colors active:scale-95",
                    active && "text-primary"
                  )}
                >
                  <span className={cn("grid h-7 w-12 place-items-center rounded-full", active && "bg-accent")}>
                    <Icon className="size-[20px]" strokeWidth={active ? 2.25 : 1.75} />
                  </span>
                  {tab.short}
                </Link>
              </li>
            );
          })}
          {extra.length > 0 && (
            <li>
              <button
                type="button"
                onClick={() => setMoreOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={moreOpen}
                className={cn(
                  "flex h-full w-full flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium text-muted-foreground active:scale-95",
                  !inTabs && "text-primary"
                )}
              >
                <span className={cn("grid h-7 w-12 place-items-center rounded-full", !inTabs && "bg-accent")}>
                  <Grid2x2 className="size-[20px]" />
                </span>
                Mais
              </button>
            </li>
          )}
        </ul>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent
          side="bottom"
          className="gap-0 rounded-t-3xl px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]"
          showCloseButton={false}
        >
          <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-border" aria-hidden />
          <SheetTitle className="sr-only">Mais opções</SheetTitle>
          <ul className="flex flex-col gap-2">
            {extra.flatMap((s) => s.items).map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className="flex min-h-14 items-center gap-3 rounded-2xl bg-muted/60 px-4 text-base font-medium active:scale-[0.98]"
                  >
                    <Icon className="size-5 text-primary" />
                    {item.title}
                  </Link>
                </li>
              );
            })}
          </ul>
        </SheetContent>
      </Sheet>
    </>
  );
}
