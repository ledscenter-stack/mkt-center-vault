import { TriangleAlert } from "lucide-react";
import { PASSWORD_CHANGE_POLICY } from "@/config/policies";
import { cn } from "@/lib/utils";

/** Aviso fixo da MKT: senhas de redes e sites só mudam com o gestor de redes avisado. */
export function PasswordPolicyNotice({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <div
      role="note"
      className={cn(
        "flex items-start gap-3 rounded-2xl border border-warning/30 bg-warning-soft px-4 py-3 text-warning",
        className
      )}
    >
      <TriangleAlert className="mt-0.5 size-5 shrink-0" />
      <div className="text-sm">
        <p className="font-semibold">{PASSWORD_CHANGE_POLICY.title}</p>
        {!compact && <p className="mt-0.5 text-foreground/80">{PASSWORD_CHANGE_POLICY.text}</p>}
      </div>
    </div>
  );
}
