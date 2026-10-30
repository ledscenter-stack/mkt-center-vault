"use client";

import { useActionState, useState } from "react";
import { ArrowLeft, ChevronRight, KeyRound } from "lucide-react";
import { activateAccount, loginWithPin, requestPinReset } from "@/server/auth-actions";
import { Field, FormMessage, SubmitButton } from "@/components/auth/form-fields";
import { PinField } from "@/components/auth/pin-field";
import { cn } from "@/lib/utils";
import { LAST_USER_COOKIE } from "@/lib/last-user";

export type LoginUser = { username: string; fullName: string; isMaster: boolean; hasPin: boolean };


function rememberUser(username: string | null) {
  document.cookie = username
    ? `${LAST_USER_COOKIE}=${encodeURIComponent(username)}; Path=/; Max-Age=31536000; SameSite=Lax; Secure`
    : `${LAST_USER_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax; Secure`;
}

type Step = { kind: "choose" } | { kind: "pin" | "activate" | "forgot"; user: LoginUser };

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
    return last ? { kind: last.hasPin ? "pin" : "activate", user: last } : { kind: "choose" };
  });

  const choose = (user: LoginUser) => {
    rememberUser(user.username);
    setStep({ kind: user.hasPin ? "pin" : "activate", user });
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
                  <span
                    className={cn(
                      "grid size-11 shrink-0 place-items-center rounded-full text-base font-bold",
                      u.isMaster ? "bg-primary text-primary-foreground" : "bg-muted"
                    )}
                  >
                    {u.fullName.slice(0, 1).toUpperCase()}
                  </span>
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
      </>
    );
  }

  const header = (
    <div className="mb-6 flex flex-col items-center gap-2 text-center">
      <span className="grid size-16 place-items-center rounded-full bg-primary text-2xl font-bold text-primary-foreground">
        {step.user.fullName.slice(0, 1).toUpperCase()}
      </span>
      <h1 className="text-xl font-bold">Olá, {step.user.fullName}</h1>
      <button
        type="button"
        onClick={back}
        className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" /> Não é você? Trocar usuário
      </button>
    </div>
  );

  return (
    <>
      {header}
      {step.kind === "pin" && (
        <PinLogin user={step.user} onForgot={() => setStep({ kind: "forgot", user: step.user })} />
      )}
      {step.kind === "activate" && <Activation user={step.user} />}
      {step.kind === "forgot" && (
        <ForgotPin user={step.user} onBack={() => setStep({ kind: "pin", user: step.user })} />
      )}
    </>
  );
}

function PinLogin({ user, onForgot }: { user: LoginUser; onForgot: () => void }) {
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
      <button type="button" onClick={onForgot} className="text-sm font-medium text-primary hover:underline">
        Esqueci meu PIN
      </button>
    </form>
  );
}

function Activation({ user }: { user: LoginUser }) {
  const [state, action] = useActionState(activateAccount, {});
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="username" value={user.username} />
      <div className="flex items-start gap-3 rounded-2xl bg-accent px-4 py-3 text-sm text-accent-foreground">
        <KeyRound className="mt-0.5 size-4 shrink-0" />
        <span>
          <strong>Primeiro acesso.</strong> Digite o código de ativação que você recebeu e crie seu
          PIN de 6 números.
        </span>
      </div>
      <FormMessage ok={false} message={state.message} />
      <Field
        label="Código de ativação"
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={8}
        placeholder="8 números"
        errors={e.code}
      />
      <PinField name="pin" label="Crie seu PIN" errors={e.pin} />
      <PinField name="confirm" label="Repita o PIN" errors={e.confirm} />
      <Field
        label="E-mail para recuperar o PIN (opcional)"
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        hint="Usado só se você esquecer o PIN. Pode cadastrar depois."
        errors={e.email}
      />
      <SubmitButton>Criar PIN e entrar</SubmitButton>
    </form>
  );
}

function ForgotPin({ user, onBack }: { user: LoginUser; onBack: () => void }) {
  const [state, action] = useActionState(requestPinReset, {});
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="username" value={user.username} />
      <div>
        <h2 className="text-lg font-semibold">Esqueci meu PIN</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Informe o e-mail de recuperação que você cadastrou. Sem e-mail cadastrado, peça a um
          administrador mestre um novo código de ativação.
        </p>
      </div>
      <FormMessage ok={state.ok} message={state.message} />
      {!state.ok && (
        <>
          <Field
            label="E-mail de recuperação"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            errors={state.fieldErrors?.email}
          />
          <SubmitButton>Enviar link</SubmitButton>
        </>
      )}
      <button type="button" onClick={onBack} className="text-sm font-medium text-primary hover:underline">
        Voltar para o PIN
      </button>
    </form>
  );
}
