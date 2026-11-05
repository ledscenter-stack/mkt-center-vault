import Image from "next/image";
import { cn } from "@/lib/utils";

export const APP_NAME = "Segurança Web MKTCenter";
export const APP_SHORT_NAME = "Segurança MKT";

/** Logo oficial da MKT Marketing Digital (círculo com fundo transparente). */
export function LogoMark({ className }: { className?: string }) {
  return (
    <Image
      src="/brand/logo.png"
      alt=""
      width={128}
      height={128}
      priority
      className={cn("size-8 shrink-0 rounded-full", className)}
    />
  );
}

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoMark className="size-10" />
      {!compact && (
        <div className="leading-none">
          <div className="font-heading text-[0.9375rem] font-extrabold tracking-wide">MKTCenter</div>
          <div className="mt-1 text-[0.625rem] font-semibold tracking-[0.28em] text-sidebar-muted uppercase">
            Segurança Web
          </div>
        </div>
      )}
    </div>
  );
}
