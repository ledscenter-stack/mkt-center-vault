import Link from "next/link";
import { ChevronRight, Globe, ImageIcon, Share2 } from "lucide-react";
import { PROJECTS, TAB_GROUPS, type ProjectTab } from "@/config/featured";
import { createClient } from "@/lib/supabase/server";
import { firstLogoUrl } from "@/server/media-kit";

const SHORTCUTS: { tab: ProjectTab; label: string; icon: typeof Globe }[] = [
  { tab: "redes", label: "Redes sociais", icon: Share2 },
  { tab: "site", label: "Site", icon: Globe },
  { tab: "midia", label: "Mídia kit", icon: ImageIcon },
];

/** Os projetos, com botões grandes para redes, site e mídia kit (respeita o RLS). */
export async function FeaturedProjects() {
  const supabase = await createClient();
  const { data: clients } = await supabase
    .from("clients")
    .select("id, name")
    .in(
      "name",
      PROJECTS.map((p) => p.client)
    );
  const byName = new Map((clients ?? []).map((c) => [c.name, c.id]));

  const projects = await Promise.all(
    PROJECTS.filter((p) => byName.has(p.client)).map(async (p) => {
      const id = byName.get(p.client)!;
      const [{ data: creds }, logo] = await Promise.all([
        supabase.from("credentials").select('credential_categories("group")').eq("client_id", id),
        firstLogoUrl(id),
      ]);
      const groups = (creds ?? []).map((c) => (c.credential_categories as unknown as { group: string } | null)?.group);
      const count = (tab: ProjectTab) =>
        groups.filter((g) => (TAB_GROUPS[tab] as string[] | undefined)?.includes(g ?? "")).length;
      return { ...p, logo, count };
    })
  );

  if (projects.length === 0) {
    return <p className="rounded-2xl bg-muted px-4 py-6 text-center text-sm">Nenhum projeto liberado para você ainda.</p>;
  }

  return (
    <ul className="grid gap-4 lg:grid-cols-3">
      {projects.map((p) => {
        const Icon = p.icon;
        return (
          <li key={p.slug} className="flex flex-col gap-4 rounded-3xl bg-card p-4 ring-1 ring-foreground/[0.06] md:p-5">
            <Link href={`/projetos/${p.slug}`} className="flex items-center gap-3">
              {p.logo ? (
                // eslint-disable-next-line @next/next/no-img-element -- link temporário do storage
                <img src={p.logo} alt="" className="size-14 shrink-0 rounded-2xl bg-muted object-contain p-1" />
              ) : (
                <span
                  className="grid size-14 shrink-0 place-items-center rounded-2xl"
                  style={{ background: p.theme.primary, color: p.theme.primaryForeground }}
                >
                  <Icon className="size-7" />
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-lg font-bold">{p.title}</span>
                <span className="block truncate text-sm text-muted-foreground">{p.subtitle}</span>
              </span>
              <ChevronRight className="size-5 text-muted-foreground" />
            </Link>
            <div className="grid grid-cols-3 gap-2">
              {SHORTCUTS.filter((s) => p.tabs.includes(s.tab)).map((s) => {
                const ShortcutIcon = s.icon;
                const n = TAB_GROUPS[s.tab] ? p.count(s.tab) : undefined;
                return (
                  <Link
                    key={s.tab}
                    href={`/projetos/${p.slug}?aba=${s.tab}`}
                    className="flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl bg-muted/70 px-1 py-3 text-center text-sm font-semibold transition active:scale-95 hover:bg-accent hover:text-accent-foreground"
                  >
                    <ShortcutIcon className="size-6" style={{ color: p.theme.primary }} />
                    {s.label}
                    {n !== undefined && (
                      <span className="text-[0.6875rem] font-normal text-muted-foreground">
                        {n === 1 ? "1 acesso" : `${n} acessos`}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
