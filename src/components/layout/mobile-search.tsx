"use client";

import { useState } from "react";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetClose, SheetContent, SheetTitle } from "@/components/ui/sheet";

/** Busca em tela cheia para celular. Mesmas regras da busca global do desktop. */
export function MobileSearch() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="size-10 md:hidden"
        aria-label="Pesquisar"
        onClick={() => setOpen(true)}
      >
        <Search className="size-5" />
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="top"
          showCloseButton={false}
          className="h-dvh gap-0 p-0 pt-[env(safe-area-inset-top)]"
        >
          <SheetTitle className="sr-only">Pesquisar</SheetTitle>
          <form
            role="search"
            onSubmit={(e) => e.preventDefault()}
            className="flex items-center gap-2 border-b px-3 py-2.5"
          >
            <Search className="size-5 shrink-0 text-muted-foreground" />
            <Input
              autoFocus
              type="search"
              name="q"
              autoComplete="off"
              enterKeyHint="search"
              placeholder="Clientes, projetos, domínios…"
              aria-label="Pesquisa global"
              className="h-11 border-none bg-transparent text-base shadow-none focus-visible:ring-0"
            />
            <SheetClose asChild>
              <Button variant="ghost" size="icon" className="size-10" aria-label="Fechar busca">
                <X className="size-5" />
              </Button>
            </SheetClose>
          </form>
          <p className="px-5 py-6 text-sm text-muted-foreground">
            A busca é ativada na Fase 7 e mostra apenas o que você tem permissão para ver.
          </p>
        </SheetContent>
      </Sheet>
    </>
  );
}
