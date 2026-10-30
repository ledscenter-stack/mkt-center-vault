import "server-only";
import type { DashboardData } from "@/lib/dashboard/types";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

const EMPTY: DashboardData = {
  connected: false,
  counts: {
    clients: 0,
    projects: 0,
    credentials: 0,
    sites: 0,
    socialAccounts: 0,
    hostingAccounts: 0,
    domains: 0,
    githubAccounts: 0,
  },
  payments: {
    monthCents: 0,
    pendingCents: 0,
    overdueCents: 0,
    pendingCount: 0,
    overdueCount: 0,
  },
  charts: {
    monthlyExpenses: [],
    byClient: [],
    hostingCosts: [],
    domainCosts: [],
    platformCosts: [],
    yearlyEvolution: [],
  },
  upcoming: [],
  alerts: [],
};

/**
 * Resumo do dashboard, sempre com a sessão do usuário (RLS): cada pessoa só
 * conta o que tem permissão de ver. Nunca lê conteúdo cifrado.
 * Sem banco configurado, devolve um estado vazio real (nenhum número fictício).
 * Gráficos, alertas e totais financeiros chegam com as Fases 6 e 7.
 */
export async function getDashboardData(): Promise<DashboardData> {
  if (!isSupabaseConfigured()) return EMPTY;
  const supabase = await createClient();

  const count = async (table: string, filter?: (q: CountQuery) => CountQuery) => {
    let query = supabase.from(table).select("id", { count: "exact", head: true }) as CountQuery;
    if (filter) query = filter(query);
    const { count: n } = await query;
    return n ?? 0;
  };

  const [clients, projects, credentials, sites, socialAccounts, hostingAccounts, domains, githubAccounts] =
    await Promise.all([
      count("clients"),
      count("projects"),
      count("credentials"),
      count("projects", (q) => q.not("site_url", "is", null)),
      count("social_accounts"),
      count("hosting_accounts"),
      count("domains"),
      count("github_accounts"),
    ]);

  return {
    ...EMPTY,
    connected: true,
    counts: { clients, projects, credentials, sites, socialAccounts, hostingAccounts, domains, githubAccounts },
  };
}

type CountQuery = {
  not: (column: string, op: string, value: null) => CountQuery;
} & PromiseLike<{ count: number | null }>;
