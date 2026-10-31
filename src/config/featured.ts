import { BedDouble, Globe, type LucideIcon, Radio } from "lucide-react";

/**
 * Os projetos atendidos pelo app. Tudo gira em torno deles.
 * `client` = nome exato do cliente cadastrado no banco.
 */
export type ProjectTab = "redes" | "site" | "midia" | "outros" | "info" | "historico";

export type Project = {
  slug: string;
  title: string;
  short: string;
  client: string;
  subtitle: string;
  icon: LucideIcon;
  /** Abas principais na ordem em que aparecem (a primeira abre por padrão). */
  tabs: ProjectTab[];
  /** Avisos fixos por aba (ex.: contas que não têm senha). */
  notes?: Partial<Record<ProjectTab, { title: string; text: string }[]>>;
  /** Identidade visual do projeto: usada no app inteiro quando o projeto está aberto. */
  theme: ProjectTheme;
  /** Logo do projeto (em /public). Sem logo, usa o ícone nas cores do projeto. */
  logo?: string;
};

export type ProjectTheme = {
  primary: string;
  primaryForeground: string;
  /** Fundo suave dos destaques e o texto sobre ele. */
  soft: string;
  softForeground: string;
  /** Menu lateral. */
  sidebar: string;
  sidebarAccent: string;
  sidebarBorder: string;
  sidebarMuted: string;
  /** Cor de destaque secundária (detalhes). */
  highlight: string;
  /** true enquanto as cores não forem confirmadas pelo cliente. */
  provisional?: boolean;
};

export const PROJECTS: Project[] = [
  {
    slug: "radio",
    title: "Rádio Conexão Católica",
    short: "Rádio",
    client: "Rádio Conexão Católica",
    subtitle: "Site e redes sociais da rádio",
    icon: Radio,
    logo: "/projects/radio.png",
    // Cores da logo: azul Rádio, azul escuro, amarelo da cruz.
    theme: {
      primary: "#1E5FD8",
      primaryForeground: "#FFFFFF",
      soft: "#E8F0FD",
      softForeground: "#123C9C",
      sidebar: "#0B2A6F",
      sidebarAccent: "#163A8A",
      sidebarBorder: "#1A3F8F",
      sidebarMuted: "#9DB4E6",
      highlight: "#FFC928",
    },
    tabs: ["redes", "site", "midia", "outros", "info"],
    notes: {
      redes: [
        {
          title: "Facebook: não tem senha",
          text: "É uma página. O acesso é feito diretamente pelo Facebook pessoal de cada gestor.",
        },
        {
          title: "YouTube: entra pela conta do Gmail oficial",
          text: "Canal @radioconexaocatolicaofical. Faça login com radioconexaocatolicaoficial@gmail.com (a senha está em “Acessos ao Gmail”).",
        },
      ],
      site: [
        {
          title: "Hostinger pede código de verificação em duas etapas",
          text: "Ao entrar na Hostinger, ela envia um código. Peça o código ao Edigar.",
        },
      ],
    },
  },
  {
    slug: "roberto",
    title: "Site do Roberto",
    short: "Roberto",
    client: "Roberto",
    subtitle: "Site do Roberto",
    icon: Globe,
    // Provisório: azul-marinho do banner "RP" do Roberto (confirmar com o cliente).
    theme: {
      primary: "#1B4FA0",
      primaryForeground: "#FFFFFF",
      soft: "#E7EEF9",
      softForeground: "#123A78",
      sidebar: "#0E2350",
      sidebarAccent: "#183466",
      sidebarBorder: "#1C3A70",
      sidebarMuted: "#A3B4D6",
      highlight: "#4FB3E8",
      provisional: true,
    },
    tabs: ["site", "redes", "midia", "outros", "info"],
  },
  {
    slug: "pousada",
    title: "Pousada",
    short: "Pousada",
    client: "Pousada",
    subtitle: "Site e redes sociais da pousada",
    icon: BedDouble,
    // Provisório até recebermos a identidade visual da pousada.
    theme: {
      primary: "#1F7A5C",
      primaryForeground: "#FFFFFF",
      soft: "#E4F3EC",
      softForeground: "#145240",
      sidebar: "#123D30",
      sidebarAccent: "#1A4D3D",
      sidebarBorder: "#1F5544",
      sidebarMuted: "#9CC7B6",
      highlight: "#E8B04B",
      provisional: true,
    },
    tabs: ["redes", "site", "midia", "outros", "info"],
  },
];

/** Categorias de acesso exibidas em cada aba. */
export const TAB_GROUPS: Partial<Record<ProjectTab, ("social" | "site" | "hosting" | "domain" | "development" | "other")[]>> = {
  redes: ["social"],
  site: ["site", "hosting", "domain", "development"],
  outros: ["other"],
};

export const projectBySlug = (slug: string) => PROJECTS.find((p) => p.slug === slug);
export const projectByClient = (client: string) => PROJECTS.find((p) => p.client === client);
