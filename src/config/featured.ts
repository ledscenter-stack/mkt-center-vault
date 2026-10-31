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
};

export const PROJECTS: Project[] = [
  {
    slug: "radio",
    title: "Rádio Conexão Católica",
    short: "Rádio",
    client: "Rádio Conexão Católica",
    subtitle: "Site e redes sociais da rádio",
    icon: Radio,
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
    tabs: ["site", "redes", "midia", "outros", "info"],
  },
  {
    slug: "pousada",
    title: "Pousada",
    short: "Pousada",
    client: "Pousada",
    subtitle: "Site e redes sociais da pousada",
    icon: BedDouble,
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
