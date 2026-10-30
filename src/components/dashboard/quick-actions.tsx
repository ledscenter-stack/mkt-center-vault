import Link from "next/link";
import { CalendarClock, Globe, KeyRound, Server, UsersRound } from "lucide-react";

const actions = [
  { label: "Credenciais", href: "/credenciais", icon: KeyRound },
  { label: "Clientes", href: "/clientes", icon: UsersRound },
  { label: "Vencimentos", href: "/financeiro/calendario", icon: CalendarClock },
  { label: "Domínios", href: "/dominios", icon: Globe },
  { label: "Hospedagens", href: "/hospedagens", icon: Server },
];

/** Atalhos para as telas mais usadas — rolagem lateral no celular. */
export function QuickActions() {
  return (
    <nav aria-label="Acesso rápido" className="-mx-4 sm:mx-0">
      <ul className="no-scrollbar flex gap-2 overflow-x-auto px-4 sm:flex-wrap sm:px-0">
        {actions.map(({ label, href, icon: Icon }) => (
          <li key={href} className="shrink-0">
            <Link
              href={href}
              className="flex h-10 items-center gap-2 rounded-full bg-card px-4 text-sm font-medium ring-1 ring-foreground/[0.08] transition active:scale-95 hover:bg-accent hover:text-accent-foreground"
            >
              <Icon className="size-4 text-primary" />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
