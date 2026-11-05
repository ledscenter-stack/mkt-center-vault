"use client";

import { usePathname } from "next/navigation";
import { findNavItem } from "@/config/navigation";

/** Título da tela atual no cabeçalho do celular. */
export function PageTitle() {
  const pathname = usePathname();
  const title = findNavItem(pathname)?.title ?? "Segurança Web";

  return <span className="truncate font-heading text-[1.0625rem] font-bold">{title}</span>;
}
