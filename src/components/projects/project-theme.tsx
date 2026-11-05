import type { Project } from "@/config/featured";

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Clareia a cor até ter contraste de leitura (≥ 4,5:1) sobre o fundo escuro do app. */
function lightenForDark(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  for (let k = 0; k <= 1; k += 0.05) {
    const mix = [r, g, b].map((c) => Math.round(c + (255 - c) * k));
    const out = "#" + mix.map((c) => c.toString(16).padStart(2, "0")).join("");
    if ((luminance(out) + 0.05) / (luminance("#18181b") + 0.05) >= 4.5) return out;
  }
  return "#ffffff";
}

/**
 * Aplica a identidade do projeto no app inteiro (menu, botões, abas), renderizado no
 * servidor para não "piscar" as cores da MKTCenter. `html:root` vence o tema base e o .dark.
 */
export function ProjectThemeStyle({ project }: { project: Project }) {
  const t = project.theme;
  const dark = lightenForDark(t.primary);
  const css = `html:root{
  --primary:${t.primary};--primary-foreground:${t.primaryForeground};--ring:${t.primary};
  --accent:${t.soft};--accent-foreground:${t.softForeground};
  --chart-1:${t.primary};
  --sidebar:${t.sidebar};--sidebar-accent:${t.sidebarAccent};--sidebar-border:${t.sidebarBorder};
  --sidebar-muted:${t.sidebarMuted};--sidebar-primary:${t.highlight};--sidebar-ring:${t.highlight};
}
html.dark:root{--accent:${t.sidebarAccent};--accent-foreground:#FFFFFF;
  --primary:${dark};--primary-foreground:#0B1020;--ring:${dark};--chart-1:${dark};}`;
  return <style>{css}</style>;
}
