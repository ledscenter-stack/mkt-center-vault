"use client";

import { usePathname } from "next/navigation";
import { findNavItem } from "@/config/navigation";

/** Título da tela atual no cabeçalho do celular. */
export function PageTitle() {
  const pathname = usePathname();
  const title = findNavItem(pathname)?.title ?? "MKT CENTER VAULT";

  return <span className="truncate font-heading text-[17px] font-bold">{title}</span>;
}
