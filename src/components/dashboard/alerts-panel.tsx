import { AlertTriangle, BellRing, CalendarClock, Globe, KeyRound, Server } from "lucide-react";
import type { AlertKind, DashboardAlert } from "@/lib/dashboard/types";
import { EmptyState, Panel } from "@/components/dashboard/panel";
import { formatShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const kindMeta: Record<AlertKind, { icon: typeof Globe; tone: string }> = {
  domain_expiring: { icon: Globe, tone: "bg-warning-soft text-warning" },
  hosting_expiring: { icon: Server, tone: "bg-warning-soft text-warning" },
  payment_overdue: { icon: AlertTriangle, tone: "bg-danger-soft text-danger" },
  payment_upcoming: { icon: CalendarClock, tone: "bg-accent text-accent-foreground" },
  credential_stale: { icon: KeyRound, tone: "bg-muted text-muted-foreground" },
};

export function AlertsPanel({ alerts }: { alerts: DashboardAlert[] }) {
  return (
    <Panel
      title="Alertas"
      description="Vencimentos, atrasos e credenciais para revisar"
      className="h-full"
    >
      {alerts.length === 0 ? (
        <EmptyState
          icon={BellRing}
          title="Nenhum alerta"
          description="Domínios, hospedagens e mensalidades próximos do vencimento aparecem aqui."
        />
      ) : (
        <ul className="flex flex-col divide-y">
          {alerts.map((alert) => {
            const meta = kindMeta[alert.kind];
            const Icon = meta.icon;
            return (
              <li key={alert.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                <div className={cn("grid size-8 shrink-0 place-items-center rounded-lg", meta.tone)}>
                  <Icon className="size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{alert.title}</div>
                  <div className="truncate text-xs text-muted-foreground">{alert.detail}</div>
                </div>
                {alert.dueDate && (
                  <div className="shrink-0 text-xs font-medium text-muted-foreground">
                    {formatShortDate(alert.dueDate)}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
