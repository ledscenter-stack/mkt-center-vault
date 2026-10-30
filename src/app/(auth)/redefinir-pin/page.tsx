"use client";

import { useActionState } from "react";
import { resetPin } from "@/server/auth-actions";
import { FormMessage, SubmitButton } from "@/components/auth/form-fields";
import { PinField } from "@/components/auth/pin-field";

export default function ResetPinPage() {
  const [state, action] = useActionState(resetPin, {});

  return (
    <>
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-bold">Novo PIN</h1>
        <p className="mt-1 text-sm text-muted-foreground">Crie um novo PIN de 6 números.</p>
      </div>
      <form action={action} className="flex flex-col gap-5" noValidate>
        <FormMessage ok={state.ok} message={state.message} />
        <PinField name="pin" label="Novo PIN" autoFocus errors={state.fieldErrors?.pin} />
        <PinField name="confirm" label="Repita o PIN" errors={state.fieldErrors?.confirm} />
        <SubmitButton>Salvar PIN</SubmitButton>
      </form>
    </>
  );
}
