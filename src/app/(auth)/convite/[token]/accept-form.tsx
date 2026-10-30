"use client";

import { useActionState } from "react";
import { acceptInvitation } from "@/server/auth-actions";
import { Field, FormMessage, SubmitButton } from "@/components/auth/form-fields";
import { PinField } from "@/components/auth/pin-field";

export function AcceptForm({ token, username }: { token: string; username: string }) {
  const [state, action] = useActionState(acceptInvitation, {});
  const e = state.fieldErrors ?? {};

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="token" value={token} />
      <FormMessage ok={state.ok} message={state.message} />
      <Field label="Seu usuário" name="usernameDisplay" value={username} readOnly disabled />
      <PinField name="pin" label="Crie seu PIN de 6 números" errors={e.pin} />
      <PinField name="confirm" label="Repita o PIN" errors={e.confirm} />
      <Field
        label="E-mail para recuperar o PIN (opcional)"
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        hint="Usado só se você esquecer o PIN."
        errors={e.email}
      />
      <SubmitButton>Criar meu acesso</SubmitButton>
    </form>
  );
}
