import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "brand" | "success" | "warning" | "danger" | "neutral";

const toneClasses: Record<Tone, string> = {
  brand: "bg-accent text-accent-foreground",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  neutral: "bg-muted text-muted-foreground",
};

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "brand",
  className,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  tone?: Tone;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-start justify-between gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/[0.06] transition-shadow hover:shadow-[0_6px_24px_-12px_rgb(24_24_27/0.25)]",
        className
      )}
    >
      <div className="min-w-0">
        <div className="truncate text-[13px] font-medium text-muted-foreground">{label}</div>
        <div className="mt-1.5 font-heading text-2xl font-bold tabular-nums tracking-tight">
          {value}
        </div>
        {hint && <div className="mt-1 truncate text-xs text-muted-foreground">{hint}</div>}
      </div>
      <div className={cn("grid size-9 shrink-0 place-items-center rounded-lg", toneClasses[tone])}>
        <Icon className="size-[18px]" />
      </div>
    </div>
  );
}
