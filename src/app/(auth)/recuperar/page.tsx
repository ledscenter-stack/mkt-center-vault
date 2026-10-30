"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requestPasswordReset } from "@/server/auth-actions";
import { Field, FormMessage, SubmitButton } from "@/components/auth/form-fields";

export default function RecoverPage() {
  const [state, action] = useActionState(requestPasswordReset, {});

  return (
    <>
      <Link
        href="/login"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Voltar
      </Link>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Recuperar acesso</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Redefine a <strong>senha de login</strong>. A senha do cofre só é recuperada com a sua
          chave de recuperação.
        </p>
      </div>
      <form action={action} className="flex flex-col gap-4" noValidate>
        <FormMessage ok={state.ok} message={state.message} />
        {!state.ok && (
          <>
            <Field
              label="E-mail da conta"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              errors={state.fieldErrors?.email}
            />
            <SubmitButton>Enviar link</SubmitButton>
          </>
        )}
      </form>
    </>
  );
}
