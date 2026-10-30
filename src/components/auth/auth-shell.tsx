import { KeyRound, ShieldCheck, UsersRound } from "lucide-react";
import { Logo, LogoMark } from "@/components/brand/logo";

const points = [
  { icon: ShieldCheck, text: "Senhas cifradas no seu dispositivo antes de chegar ao servidor" },
  { icon: UsersRound, text: "Três administradores mestres e visualizadores com acesso por cliente" },
  { icon: KeyRound, text: "Cada acesso a senha registrado na auditoria" },
];

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="relative hidden overflow-hidden bg-sidebar p-12 text-sidebar-foreground lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-40 -right-40 size-[520px] rounded-full bg-primary/25 blur-3xl"
        />
        <Logo />
        <div className="relative max-w-md">
          <h1 className="font-heading text-4xl leading-tight font-extrabold text-white">
            O cofre da MKT Center para tudo o que move os seus clientes.
          </h1>
          <ul className="mt-8 flex flex-col gap-4">
            {points.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-sm text-sidebar-foreground/85">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-sidebar-accent">
                  <Icon className="size-4 text-sidebar-primary" />
                </span>
                <span className="pt-1.5">{text}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-sidebar-muted">
          Uso exclusivo da MKT Center Marketing Digital.
        </p>
      </aside>

      <main className="flex flex-col px-5 pt-[calc(env(safe-area-inset-top)+2.5rem)] pb-[calc(env(safe-area-inset-bottom)+2rem)] sm:px-10 lg:justify-center lg:py-12">
        <div className="mx-auto flex w-full max-w-sm flex-col">
          <div className="mb-8 flex flex-col items-center gap-3 text-center lg:hidden">
            <LogoMark className="size-14 rounded-2xl" />
            <div className="font-heading text-sm font-extrabold tracking-[0.14em]">
              MKT CENTER <span className="text-primary">VAULT</span>
            </div>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
