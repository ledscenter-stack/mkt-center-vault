"use client";

import { useActionState, useState } from "react";
import { ArrowLeft, ChevronRight, MessageCircle, Sparkles } from "lucide-react";
import { createFirstPin, loginWithPin } from "@/server/auth-actions";
import { FormMessage, SubmitButton } from "@/components/auth/form-fields";
import { PinField } from "@/components/auth/pin-field";
import { UserAvatar } from "@/components/shared/user-avatar";
import { LAST_USER_COOKIE } from "@/lib/last-user";
import { SUPPORT } from "@/config/policies";

export type LoginUser = { username: string; fullName: string; isMaster: boolean; hasPin: boolean };

function rememberUser(username: string | null) {
  document.cookie = username
    ? `${LAST_USER_COOKIE}=${encodeURIComponent(username)}; Path=/; Max-Age=31536000; SameSite=Lax; Secure`
    : `${LAST_USER_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax; Secure`;
}

type Step = { kind: "choose" } | { kind: "pin" | "create"; user: LoginUser };

export function LoginFlow({
  users,
  notice,
  lastUsername,
}: {
  users: LoginUser[];
  notice?: string;
  lastUsername?: string;
}) {
  const [step, setStep] = useState<Step>(() => {
    const last = users.find((u) => u.username === lastUsername);
    return last ? { kind: last.hasPin ? "pin" : "create", user: last } : { kind: "choose" };
  });

  const choose = (user: LoginUser) => {
    rememberUser(user.username);
    setStep({ kind: user.hasPin ? "pin" : "create", user });
  };

  const back = () => {
    rememberUser(null);
    setStep({ kind: "choose" });
  };

  if (step.kind === "choose") {
    return (
      <>
        <div className="mb-6 text-center lg:text-left">
          <h1 className="text-2xl font-bold">Quem está acessando?</h1>
          <p className="mt-1 text-sm text-muted-foreground">Toque no seu nome para entrar.</p>
        </div>
        <FormMessage ok={false} message={notice} />
        {users.length === 0 ? (
          <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
            Nenhum usuário disponível ainda.
          </p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {users.map((u) => (
              <li key={u.username}>
                <button
                  type="button"
                  onClick={() => choose(u)}
                  className="flex w-full items-center gap-3 rounded-2xl bg-card p-3 text-left ring-1 ring-foreground/[0.08] transition active:scale-[0.98] hover:bg-accent"
                >
                  <UserAvatar username={u.username} name={u.fullName} highlight={u.isMaster} className="size-12" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{u.fullName}</span>
                    <span className="block text-xs text-muted-foreground">
                      {u.isMaster ? "Administrador mestre" : "Visualizador"}
                      {!u.hasPin && " · primeiro acesso"}
                    </span>
                  </span>
                  <ChevronRight className="size-5 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <SupportContact className="mt-8" />
      </>
    );
  }

  return (
    <>
      <div className="mb-6 flex flex-col items-center gap-2 text-center">
        <UserAvatar username={step.user.username} name={step.user.fullName} className="size-24 text-3xl" />
        <h1 className="text-xl font-bold">Olá, {step.user.fullName}</h1>
        <button
          type="button"
          onClick={back}
          className="inline-flex min-h-11 items-center gap-1 rounded-lg px-3 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Não é você? Trocar usuário
        </button>
      </div>
      {step.kind === "pin" ? <PinLogin user={step.user} /> : <CreatePin user={step.user} />}
      <SupportContact className="mt-8" />
    </>
  );
}

function PinLogin({ user }: { user: LoginUser }) {
  const [state, action] = useActionState(loginWithPin, {});
  return (
    <form action={action} className="flex flex-col items-center gap-5" noValidate>
      <input type="hidden" name="username" value={user.username} />
      <FormMessage ok={false} message={state.message} />
      <PinField
        key={state.message ?? "pin"}
        name="pin"
        label="Digite seu PIN"
        autoFocus
        errors={state.fieldErrors?.pin}
        onComplete={(input) => input.form?.requestSubmit()}
      />
      <SubmitButton>Entrar</SubmitButton>
    </form>
  );
}

function CreatePin({ user }: { user: LoginUser }) {
  const [state, action] = useActionState(createFirstPin, {});
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="username" value={user.username} />
      <div className="flex items-start gap-3 rounded-2xl bg-accent px-4 py-3 text-sm text-accent-foreground">
        <Sparkles className="mt-0.5 size-4 shrink-0" />
        <span>
          <strong>Primeiro acesso.</strong> Crie seu PIN de 6 números. Ele será pedido sempre que você
          entrar.
        </span>
      </div>
      <FormMessage ok={false} message={state.message} />
      <PinField name="pin" label="Crie seu PIN" autoFocus errors={e.pin} />
      <PinField name="confirm" label="Repita o PIN" errors={e.confirm} />
      <SubmitButton>Criar PIN e entrar</SubmitButton>
    </form>
  );
}

function SupportContact({ className }: { className?: string }) {
  return (
    <div className={className}>
      <a
        href={SUPPORT.whatsapp}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-3 rounded-2xl bg-card p-3 ring-1 ring-foreground/[0.08] transition hover:bg-accent"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#25D366] text-white">
          <MessageCircle className="size-5" />
        </span>
        <span className="min-w-0 text-sm">
          <span className="block font-semibold">Esqueceu o PIN?</span>
          <span className="block text-muted-foreground">Fale com o suporte no WhatsApp: {SUPPORT.label}</span>
          <span className="sr-only">(abre o WhatsApp em outra janela)</span>
        </span>
      </a>
    </div>
  );
}
