import { Hammer } from "lucide-react";
import { findNavItem } from "@/config/navigation";

/** Página de módulo ainda não implementado — deixa explícito em qual fase ele chega. */
export function ModulePending({ href, summary }: { href: string; summary: string }) {
  const item = findNavItem(href);
  const Icon = item?.icon ?? Hammer;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        {/* No celular o título já está no cabeçalho do app */}
        <h1 className="sr-only text-[28px] font-bold md:not-sr-only">{item?.title}</h1>
        <p className="text-sm text-muted-foreground">{summary}</p>
      </div>
      <div className="flex min-h-72 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed bg-card px-6 py-12 text-center">
        <div className="grid size-12 place-items-center rounded-xl bg-accent text-accent-foreground">
          <Icon className="size-6" />
        </div>
        <div className="font-heading text-lg font-semibold">Módulo em desenvolvimento</div>
        <p className="max-w-md text-sm text-muted-foreground">
          Este módulo será entregue na <strong>Fase {item?.phase}</strong> do roadmap. Nenhuma
          funcionalidade é simulada antes disso.
        </p>
      </div>
    </div>
  );
}
