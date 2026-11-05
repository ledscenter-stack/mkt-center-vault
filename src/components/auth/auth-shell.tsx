import { KeyRound, ShieldCheck, UsersRound } from "lucide-react";
import { Logo, LogoMark } from "@/components/brand/logo";
import { AccessibilityMenu, ThemeToggle } from "@/components/layout/theme-toggle";

const points = [
  { icon: ShieldCheck, text: "Senhas dos clientes cifradas, com a chave guardada fora do banco de dados" },
  { icon: UsersRound, text: "Entrada com PIN e cofre que se bloqueia sozinho" },
  { icon: KeyRound, text: "Cada acesso a senha registrado na auditoria" },
];

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <a
          href="#conteudo"
          className="sr-only z-50 rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Pular para o conteúdo
        </a>
      <aside className="relative hidden overflow-hidden bg-sidebar p-12 text-sidebar-foreground lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-40 -right-40 size-[520px] rounded-full bg-primary/25 blur-3xl"
        />
        <Logo />
        <div className="relative max-w-md">
          <h1 className="font-heading text-4xl leading-tight font-extrabold text-white">
            Segurança Web MKTCenter: os acessos dos seus clientes, protegidos em um só lugar.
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
          Uso exclusivo da MKT Marketing Digital.
        </p>
      </aside>

      <main id="conteudo" tabIndex={-1} className="relative flex flex-col px-5 outline-none pt-[calc(env(safe-area-inset-top)+2.5rem)] pb-[calc(env(safe-area-inset-bottom)+2rem)] sm:px-10 lg:justify-center lg:py-12">
        <div className="absolute top-[calc(env(safe-area-inset-top)+0.5rem)] right-3 flex gap-1">
          <AccessibilityMenu />
          <ThemeToggle />
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-col">
          <div className="mb-8 flex flex-col items-center gap-3 text-center lg:hidden">
            <LogoMark className="size-24 drop-shadow-lg" />
            <div className="leading-tight">
              <div className="font-heading text-lg font-extrabold">MKTCenter</div>
              <div className="text-[0.6875rem] font-semibold tracking-[0.28em] text-muted-foreground uppercase">
                Segurança Web
              </div>
            </div>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
