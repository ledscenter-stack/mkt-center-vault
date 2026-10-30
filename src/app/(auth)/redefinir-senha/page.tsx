"use client";

import { useActionState } from "react";
import { updatePassword } from "@/server/auth-actions";
import { FormMessage, PasswordField, SubmitButton } from "@/components/auth/form-fields";

const HINT = "Mínimo de 12 caracteres, com maiúscula, minúscula e número.";

export default function ResetPasswordPage() {
  const [state, action] = useActionState(updatePassword, {});

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Nova senha de login</h1>
        <p className="mt-1 text-sm text-muted-foreground">Escolha uma senha forte e exclusiva.</p>
      </div>
      <form action={action} className="flex flex-col gap-4" noValidate>
        <FormMessage ok={state.ok} message={state.message} />
        <PasswordField
          label="Nova senha"
          name="password"
          autoComplete="new-password"
          hint={HINT}
          errors={state.fieldErrors?.password}
        />
        <PasswordField
          label="Confirme a nova senha"
          name="confirm"
          autoComplete="new-password"
          errors={state.fieldErrors?.confirm}
        />
        <SubmitButton>Salvar nova senha</SubmitButton>
      </form>
    </>
  );
}
