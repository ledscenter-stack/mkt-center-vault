import type { Project } from "@/config/featured";

/**
 * Aplica a identidade do projeto no app inteiro (menu, botões, abas), renderizado no
 * servidor para não "piscar" as cores da MKTCenter. `html:root` vence o tema base e o .dark.
 */
export function ProjectThemeStyle({ project }: { project: Project }) {
  const t = project.theme;
  const css = `html:root{
  --primary:${t.primary};--primary-foreground:${t.primaryForeground};--ring:${t.primary};
  --accent:${t.soft};--accent-foreground:${t.softForeground};
  --chart-1:${t.primary};
  --sidebar:${t.sidebar};--sidebar-accent:${t.sidebarAccent};--sidebar-border:${t.sidebarBorder};
  --sidebar-muted:${t.sidebarMuted};--sidebar-primary:${t.highlight};--sidebar-ring:${t.highlight};
}
html.dark:root{--accent:${t.sidebarAccent};--accent-foreground:#FFFFFF;}`;
  return <style>{css}</style>;
}
