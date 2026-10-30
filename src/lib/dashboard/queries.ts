import "server-only";
import type { DashboardData } from "@/lib/dashboard/types";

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
 * Resumo do dashboard.
 *
 * Fase 1: sem banco conectado, devolve um estado vazio real (nenhum número fictício).
 * Fase 7: passa a agregar via Supabase com a sessão do usuário, sob RLS,
 * retornando apenas metadados — nunca conteúdo de credenciais.
 */
export async function getDashboardData(): Promise<DashboardData> {
  return EMPTY;
}
