"use client";

import { useEffect, useRef } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

/**
 * Campo da pesquisa global. A consulta real (Fase 7) roda no servidor,
 * respeita RLS e nunca devolve segredos — só metadados autorizados.
 */
export function GlobalSearch() {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        ref.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <form role="search" className="relative w-full max-w-md" onSubmit={(e) => e.preventDefault()}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        ref={ref}
        type="search"
        name="q"
        autoComplete="off"
        placeholder="Buscar no cofre…"
        aria-label="Pesquisa global"
        className="h-9 rounded-lg border-transparent bg-muted pr-14 pl-9 shadow-none focus-visible:border-input focus-visible:bg-card"
      />
      <kbd className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 rounded border bg-card px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:block">
        Ctrl K
      </kbd>
    </form>
  );
}
