import { CalendarCheck2 } from "lucide-react";
import type { PaymentStatus, UpcomingDue } from "@/lib/dashboard/types";
import { EmptyState, Panel } from "@/components/dashboard/panel";
import { formatCurrency, formatShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export const statusMeta: Record<PaymentStatus, { label: string; className: string }> = {
  paid: { label: "Pago", className: "bg-success-soft text-success" },
  pending: { label: "Pendente", className: "bg-warning-soft text-warning" },
  overdue: { label: "Atrasado", className: "bg-danger-soft text-danger" },
  cancelled: { label: "Cancelado", className: "bg-muted text-muted-foreground" },
};

export function UpcomingList({ items }: { items: UpcomingDue[] }) {
  return (
    <Panel title="Próximos vencimentos" description="Próximos 30 dias" className="h-full">
      {items.length === 0 ? (
        <EmptyState
          icon={CalendarCheck2}
          title="Nada a vencer"
          description="Cadastre pagamentos no módulo Financeiro para acompanhar os vencimentos."
        />
      ) : (
        <ul className="flex flex-col divide-y">
          {items.map((item) => {
            const status = statusMeta[item.status];
            return (
              <li key={item.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <div className="w-12 shrink-0 text-center">
                  <div className="text-xs font-semibold uppercase text-muted-foreground">
                    {formatShortDate(item.dueDate)}
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{item.description}</div>
                  <div className="truncate text-xs text-muted-foreground">{item.clientName}</div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="text-sm font-semibold tabular-nums">
                    {formatCurrency(item.amountCents)}
                  </span>
                  <span
                    className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", status.className)}
                  >
                    {status.label}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
