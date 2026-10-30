import { cn } from "@/lib/utils";

/** Marca: escudo com fechadura, desenhado em SVG para funcionar em qualquer tema. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={cn("size-8 shrink-0", className)}
    >
      <rect width="32" height="32" rx="8" fill="#1268C5" />
      <path
        d="M16 6.5 8.5 9.2v6.1c0 4.6 3.1 8.6 7.5 10.2 4.4-1.6 7.5-5.6 7.5-10.2V9.2L16 6.5Z"
        fill="none"
        stroke="#fff"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="14.6" r="2.2" fill="#fff" />
      <path d="M16 16.4v3.6" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      {!compact && (
        <div className="leading-none">
          <div className="font-heading text-[13px] font-extrabold tracking-[0.14em]">
            MKT CENTER
          </div>
          <div className="mt-1 text-[10px] font-semibold tracking-[0.42em] text-sidebar-muted">
            VAULT
          </div>
        </div>
      )}
    </div>
  );
}
