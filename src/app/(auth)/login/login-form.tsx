"use client";

import { useActionState } from "react";
import Link from "next/link";
import { signIn } from "@/server/auth-actions";
import { Field, FormMessage, PasswordField, SubmitButton } from "@/components/auth/form-fields";

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const [state, action] = useActionState(signIn, {});

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="next" value={next ?? ""} />
      <FormMessage ok={false} message={state.message ?? notice} />
      <Field
        label="E-mail"
        name="email"
        type="email"
        autoComplete="username"
        inputMode="email"
        required
        errors={state.fieldErrors?.email}
      />
      <PasswordField
        label="Senha de login"
        name="password"
        autoComplete="current-password"
        required
        errors={state.fieldErrors?.password}
      />
      <div className="-mt-1 flex justify-end">
        <Link href="/recuperar" className="text-sm font-medium text-primary hover:underline">
          Esqueci a senha
        </Link>
      </div>
      <SubmitButton>Entrar</SubmitButton>
    </form>
  );
}
