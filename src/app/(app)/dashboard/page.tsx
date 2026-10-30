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
import { InventoryTile } from "@/components/dashboard/inventory-tile";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { Panel } from "@/components/dashboard/panel";
import { RankingChart, TrendChart } from "@/components/dashboard/charts";
import { AlertsPanel } from "@/components/dashboard/alerts-panel";
import { UpcomingList } from "@/components/dashboard/upcoming-list";
import { getDashboardData } from "@/lib/dashboard/queries";
import { PasswordPolicyNotice } from "@/components/vault/password-policy-notice";
import { formatCurrency, formatInteger } from "@/lib/format";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const data = await getDashboardData();
  const { counts, payments, charts } = data;

  const inventory = [
    { label: "Clientes", value: counts.clients, icon: UsersRound, href: "/clientes" },
    { label: "Projetos", value: counts.projects, icon: FolderKanban, href: "/projetos" },
    { label: "Credenciais", value: counts.credentials, icon: KeyRound, href: "/credenciais" },
    { label: "Sites", value: counts.sites, icon: MonitorSmartphone, href: "/credenciais" },
    { label: "Redes sociais", value: counts.socialAccounts, icon: Share2, href: "/redes-sociais" },
    { label: "Hospedagens", value: counts.hostingAccounts, icon: Server, href: "/hospedagens" },
    { label: "Domínios", value: counts.domains, icon: Globe, href: "/dominios" },
    { label: "GitHub", value: counts.githubAccounts, icon: FolderGit2, href: "/github" },
  ];

  return (
    <div className="flex flex-col gap-5 md:gap-6">
      {/* No celular o título já aparece no cabeçalho do app */}
      <div className="hidden flex-col gap-1 md:flex">
        <h1 className="text-[28px] font-bold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Visão consolidada de clientes, cofre e compromissos financeiros.
        </p>
      </div>

      {!data.connected && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-primary/20 bg-accent px-4 py-3 text-[13px] text-accent-foreground md:text-sm"
        >
          <Database className="mt-0.5 size-4 shrink-0" />
          <div>
            <span className="font-semibold">Banco de dados ainda não conectado.</span>{" "}
            Os valores estão zerados porque nada foi cadastrado — sem números de exemplo.
            Login e banco entram na Fase 2.
          </div>
        </div>
      )}

      <PasswordPolicyNotice />

      <QuickActions />

      {/* Financeiro do mês: carrossel no celular, grade no desktop */}
      <section aria-label="Pagamentos" className="-mx-4 sm:mx-0">
        <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 xl:grid-cols-4">
          <StatCard
            label="Pagamentos do mês"
            value={formatCurrency(payments.monthCents)}
            icon={CircleDollarSign}
            tone="brand"
            className="w-[72%] shrink-0 snap-start sm:w-auto"
          />
          <StatCard
            label="Pendentes"
            value={formatCurrency(payments.pendingCents)}
            hint={`${formatInteger(payments.pendingCount)} lançamento(s)`}
            icon={CalendarClock}
            tone="warning"
            className="w-[72%] shrink-0 snap-start sm:w-auto"
          />
          <StatCard
            label="Atrasados"
            value={formatCurrency(payments.overdueCents)}
            hint={`${formatInteger(payments.overdueCount)} lançamento(s)`}
            icon={AlertTriangle}
            tone="danger"
            className="w-[72%] shrink-0 snap-start sm:w-auto"
          />
          <StatCard
            label="Próximos vencimentos"
            value={formatInteger(data.upcoming.length)}
            hint="nos próximos 30 dias"
            icon={CalendarClock}
            tone="neutral"
            className="w-[72%] shrink-0 snap-start sm:w-auto"
          />
        </div>
      </section>

      {/* Inventário: ícones tocáveis */}
      <section aria-label="Inventário">
        <h2 className="mb-2.5 text-[15px] font-semibold md:sr-only">Inventário</h2>
        <div className="grid grid-cols-4 gap-2 md:gap-3 lg:grid-cols-8">
          {inventory.map((item) => (
            <InventoryTile
              key={item.label}
              label={item.label}
              value={formatInteger(item.value)}
              href={item.href}
              icon={item.icon}
            />
          ))}
        </div>
      </section>

      {/* No celular, alertas e vencimentos vêm antes dos gráficos */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel
          title="Despesas mensais"
          description="Últimos 12 meses"
          className="order-2 xl:order-1 xl:col-span-2"
        >
          <TrendChart data={charts.monthlyExpenses} xKey="month" height={260} />
        </Panel>
        <div className="order-1 grid gap-4 md:grid-cols-2 xl:order-2 xl:grid-cols-1">
          <AlertsPanel alerts={data.alerts} />
          <div className="xl:hidden">
            <UpcomingList items={data.upcoming} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <Panel title="Pagamentos por cliente" description="Total do ano">
          <RankingChart data={charts.byClient} />
        </Panel>
        <Panel title="Custos de plataformas" description="Por fornecedor, no ano">
          <RankingChart data={charts.platformCosts} />
        </Panel>
        <div className="hidden xl:block">
          <UpcomingList items={data.upcoming} />
        </div>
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
