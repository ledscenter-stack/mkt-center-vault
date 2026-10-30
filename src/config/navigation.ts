import {
  BarChart3,
  CalendarClock,
  FolderKanban,
  FolderGit2,
  Globe,
  KeyRound,
  LayoutDashboard,
  type LucideIcon,
  Mail,
  ScrollText,
  Server,
  Settings,
  Share2,
  ShieldCheck,
  UsersRound,
  UserCog,
  Wallet,
} from "lucide-react";

export type Role = "master" | "viewer";

export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  /** Papéis que enxergam o item. A autorização real é feita no servidor e em RLS. */
  roles: Role[];
  /** Fase do roadmap em que o módulo é entregue. */
  phase: number;
};

export type NavSection = { label: string; items: NavItem[] };

const ALL: Role[] = ["master", "viewer"];
const MASTER: Role[] = ["master"];

export const navigation: NavSection[] = [
  {
    label: "Visão geral",
    items: [
      { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard, roles: ALL, phase: 7 },
      { title: "Clientes", href: "/clientes", icon: UsersRound, roles: ALL, phase: 4 },
      { title: "Projetos", href: "/projetos", icon: FolderKanban, roles: ALL, phase: 5 },
    ],
  },
  {
    label: "Cofre",
    items: [
      { title: "Credenciais", href: "/credenciais", icon: KeyRound, roles: ALL, phase: 4 },
      { title: "Redes sociais", href: "/redes-sociais", icon: Share2, roles: ALL, phase: 5 },
      { title: "Hospedagens", href: "/hospedagens", icon: Server, roles: ALL, phase: 5 },
      { title: "Domínios", href: "/dominios", icon: Globe, roles: ALL, phase: 5 },
      { title: "GitHub", href: "/github", icon: FolderGit2, roles: ALL, phase: 5 },
    ],
  },
  {
    label: "Financeiro",
    items: [
      { title: "Pagamentos", href: "/financeiro", icon: Wallet, roles: ALL, phase: 6 },
      { title: "Vencimentos", href: "/financeiro/calendario", icon: CalendarClock, roles: ALL, phase: 6 },
      { title: "Relatórios", href: "/relatorios", icon: BarChart3, roles: MASTER, phase: 7 },
    ],
  },
  {
    label: "Administração",
    items: [
      { title: "Usuários", href: "/usuarios", icon: UserCog, roles: MASTER, phase: 2 },
      { title: "Convites", href: "/convites", icon: Mail, roles: MASTER, phase: 2 },
      { title: "Auditoria", href: "/auditoria", icon: ScrollText, roles: MASTER, phase: 8 },
      { title: "Segurança", href: "/seguranca", icon: ShieldCheck, roles: ALL, phase: 3 },
      { title: "Configurações", href: "/configuracoes", icon: Settings, roles: MASTER, phase: 2 },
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

export function findNavItem(href: string): NavItem | undefined {
  return navigation.flatMap((s) => s.items).find((i) => i.href === href);
}
