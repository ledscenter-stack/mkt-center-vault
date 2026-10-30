import Link from "next/link";
import type { LucideIcon } from "lucide-react";

/** Contador compacto e tocável: abre o módulo correspondente. */
export function InventoryTile({
  label,
  value,
  href,
  icon: Icon,
}: {
  label: string;
  value: string;
  href: string;
  icon: LucideIcon;
}) {
  return (
    <Link
      href={href}
      className="flex flex-col items-center gap-1.5 rounded-2xl bg-card px-1 py-3 text-center ring-1 ring-foreground/[0.06] transition active:scale-[0.97] md:items-start md:px-4 md:py-3.5 md:text-left md:hover:shadow-[0_6px_24px_-12px_rgb(24_24_27/0.25)]"
    >
      <span className="grid size-9 place-items-center rounded-xl bg-accent text-accent-foreground">
        <Icon className="size-[18px]" />
      </span>
      <span className="font-heading text-lg leading-none font-bold tabular-nums md:mt-1 md:text-2xl">
        {value}
      </span>
      <span className="line-clamp-1 w-full text-[11px] text-muted-foreground md:text-[13px]">
        {label}
      </span>
    </Link>
  );
}
