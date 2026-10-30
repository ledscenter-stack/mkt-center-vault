"use client";

import { useActionState } from "react";
import { acceptInvitation } from "@/server/auth-actions";
import { Field, FormMessage, PasswordField, SubmitButton } from "@/components/auth/form-fields";

export function AcceptForm({ token, email }: { token: string; email: string }) {
  const [state, action] = useActionState(acceptInvitation, {});
  const e = state.fieldErrors ?? {};

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="token" value={token} />
      <FormMessage ok={state.ok} message={state.message} />
      <Field label="E-mail" name="emailDisplay" value={email} readOnly disabled />
      <Field label="Seu nome completo" name="fullName" autoComplete="name" errors={e.fullName} />
      <PasswordField
        label="Crie sua senha de login"
        name="password"
        autoComplete="new-password"
        hint="Mínimo de 12 caracteres, com maiúscula, minúscula e número."
        errors={e.password}
      />
      <PasswordField
        label="Confirme a senha"
        name="confirm"
        autoComplete="new-password"
        errors={e.confirm}
      />
      <SubmitButton>Criar minha conta</SubmitButton>
    </form>
  );
}
