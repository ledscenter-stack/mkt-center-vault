export type PaymentStatus = "paid" | "pending" | "overdue" | "cancelled";

export type DashboardCounts = {
  clients: number;
  projects: number;
  credentials: number;
  sites: number;
  socialAccounts: number;
  hostingAccounts: number;
  domains: number;
  githubAccounts: number;
};

export type PaymentTotals = {
  /** Valores em centavos (BRL) para evitar erro de ponto flutuante. */
  monthCents: number;
  pendingCents: number;
  overdueCents: number;
  pendingCount: number;
  overdueCount: number;
};

export type MonthlyPoint = { month: string; totalCents: number };
export type NamedValue = { name: string; totalCents: number };

export type UpcomingDue = {
  id: string;
  description: string;
  clientName: string;
  dueDate: string; // ISO yyyy-mm-dd
  amountCents: number;
  status: PaymentStatus;
};

export type AlertKind =
  | "domain_expiring"
  | "hosting_expiring"
  | "payment_overdue"
  | "payment_upcoming"
  | "credential_stale";

export type DashboardAlert = {
  id: string;
  kind: AlertKind;
  title: string;
  detail: string;
  dueDate?: string;
};

export type DashboardData = {
  /** false enquanto o Supabase não está configurado (antes da Fase 2). */
  connected: boolean;
  counts: DashboardCounts;
  payments: PaymentTotals;
  charts: {
    monthlyExpenses: MonthlyPoint[];
    byClient: NamedValue[];
    hostingCosts: MonthlyPoint[];
    domainCosts: MonthlyPoint[];
    platformCosts: NamedValue[];
    yearlyEvolution: { year: string; totalCents: number }[];
  };
  upcoming: UpcomingDue[];
  alerts: DashboardAlert[];
};
