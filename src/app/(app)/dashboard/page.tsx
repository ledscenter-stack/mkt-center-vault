import type { Metadata } from "next";
import {
  AlertTriangle,
  CalendarClock,
  CircleDollarSign,
  Database,
  FolderKanban,
  FolderGit2,
  Globe,
  KeyRound,
  MonitorSmartphone,
  Server,
  Share2,
  UsersRound,
} from "lucide-react";
import { StatCard } from "@/components/dashboard/stat-card";
import { Panel } from "@/components/dashboard/panel";
import { RankingChart, TrendChart } from "@/components/dashboard/charts";
import { AlertsPanel } from "@/components/dashboard/alerts-panel";
import { UpcomingList } from "@/components/dashboard/upcoming-list";
import { getDashboardData } from "@/lib/dashboard/queries";
import { formatCurrency, formatInteger } from "@/lib/format";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const data = await getDashboardData();
  const { counts, payments, charts } = data;

  const inventory = [
    { label: "Clientes", value: counts.clients, icon: UsersRound },
    { label: "Projetos", value: counts.projects, icon: FolderKanban },
    { label: "Credenciais", value: counts.credentials, icon: KeyRound },
    { label: "Sites", value: counts.sites, icon: MonitorSmartphone },
    { label: "Redes sociais", value: counts.socialAccounts, icon: Share2 },
    { label: "Hospedagens", value: counts.hostingAccounts, icon: Server },
    { label: "Domínios", value: counts.domains, icon: Globe },
    { label: "Contas GitHub", value: counts.githubAccounts, icon: FolderGit2 },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold sm:text-[28px]">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Visão consolidada de clientes, cofre e compromissos financeiros.
        </p>
      </div>

      {!data.connected && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-primary/20 bg-accent px-4 py-3 text-sm text-accent-foreground"
        >
          <Database className="mt-0.5 size-4 shrink-0" />
          <div>
            <span className="font-semibold">Banco de dados ainda não conectado.</span>{" "}
            Os indicadores mostram zero porque nenhum dado foi cadastrado — não há números de
            exemplo. A conexão com o Supabase e o login entram na Fase 2.
          </div>
        </div>
      )}

      {/* Financeiro do mês */}
      <section aria-label="Pagamentos" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Pagamentos do mês"
          value={formatCurrency(payments.monthCents)}
          icon={CircleDollarSign}
          tone="brand"
        />
        <StatCard
          label="Pendentes"
          value={formatCurrency(payments.pendingCents)}
          hint={`${formatInteger(payments.pendingCount)} lançamento(s)`}
          icon={CalendarClock}
          tone="warning"
        />
        <StatCard
          label="Atrasados"
          value={formatCurrency(payments.overdueCents)}
          hint={`${formatInteger(payments.overdueCount)} lançamento(s)`}
          icon={AlertTriangle}
          tone="danger"
        />
        <StatCard
          label="Próximos vencimentos"
          value={formatInteger(data.upcoming.length)}
          hint="nos próximos 30 dias"
          icon={CalendarClock}
          tone="neutral"
        />
      </section>

      {/* Inventário */}
      <section aria-label="Inventário" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {inventory.map((item) => (
          <StatCard
            key={item.label}
            label={item.label}
            value={formatInteger(item.value)}
            icon={item.icon}
            tone="brand"
          />
        ))}
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel
          title="Despesas mensais"
          description="Últimos 12 meses"
          className="xl:col-span-2"
        >
          <TrendChart data={charts.monthlyExpenses} xKey="month" height={260} />
        </Panel>
        <AlertsPanel alerts={data.alerts} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <Panel title="Pagamentos por cliente" description="Total do ano">
          <RankingChart data={charts.byClient} />
        </Panel>
        <Panel title="Custos de plataformas" description="Por fornecedor, no ano">
          <RankingChart data={charts.platformCosts} />
        </Panel>
        <UpcomingList items={data.upcoming} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel title="Custos de hospedagem" description="Por mês">
          <TrendChart data={charts.hostingCosts} xKey="month" height={200} />
        </Panel>
        <Panel title="Custos de domínios" description="Por mês">
          <TrendChart data={charts.domainCosts} xKey="month" height={200} />
        </Panel>
        <Panel title="Evolução anual dos gastos" description="Total por ano">
          <TrendChart data={charts.yearlyEvolution} xKey="year" height={200} />
        </Panel>
      </div>
    </div>
  );
}
