import { Home, Mail, type LucideIcon, UsersRound } from "lucide-react";
import { PROJECTS } from "@/config/featured";

export type Role = "master" | "viewer";

export type NavItem = {
  title: string;
  /** Rótulo curto (barra inferior do celular). */
  short: string;
  href: string;
  icon: LucideIcon;
  /** Papéis que enxergam o item. A autorização real é feita no servidor e em RLS. */
  roles: Role[];
};

export type NavSection = { label: string; items: NavItem[] };

const ALL: Role[] = ["master", "viewer"];
const MASTER: Role[] = ["master"];

export const navigation: NavSection[] = [
  {
    label: "Início",
    items: [{ title: "Início", short: "Início", href: "/dashboard", icon: Home, roles: ALL }],
  },
  {
    label: "Projetos",
    items: PROJECTS.map((p) => ({
      title: p.title,
      short: p.short,
      href: `/projetos/${p.slug}`,
      icon: p.icon,
      roles: ALL,
    })),
  },
  {
    label: "Administração",
    items: [
      { title: "Pessoas com acesso", short: "Pessoas", href: "/usuarios", icon: UsersRound, roles: MASTER },
      { title: "Convidar alguém", short: "Convidar", href: "/convites", icon: Mail, roles: MASTER },
    ],
  },
];

export function navigationFor(role: Role): NavSection[] {
  return navigation
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => item.roles.includes(role)),
    }))
    .filter((section) => section.items.length > 0);
}

export function findNavItem(pathname: string): NavItem | undefined {
  const items = navigation.flatMap((s) => s.items);
  return items.find((i) => i.href === pathname) ?? items.find((i) => pathname.startsWith(`${i.href}/`));
}
