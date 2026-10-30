"use client";

import { useActionState } from "react";
import { setupFirstMaster } from "@/server/auth-actions";
import { Field, FormMessage, PasswordField, SubmitButton } from "@/components/auth/form-fields";

export function SetupForm() {
  const [state, action] = useActionState(setupFirstMaster, {});
  const e = state.fieldErrors ?? {};

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormMessage ok={state.ok} message={state.message} />
      <PasswordField
        label="Token de instalação"
        name="setupToken"
        autoComplete="off"
        hint="Definido na variável VAULT_SETUP_TOKEN do servidor."
        errors={e.setupToken}
      />
      <Field
        label="Nome da organização"
        name="organizationName"
        defaultValue="MKT Center Marketing Digital"
        errors={e.organizationName}
      />
      <Field label="Seu nome completo" name="fullName" autoComplete="name" errors={e.fullName} />
      <Field
        label="Seu e-mail"
        name="email"
        type="email"
        inputMode="email"
        autoComplete="username"
        errors={e.email}
      />
      <PasswordField
        label="Senha de login"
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
      <SubmitButton>Criar administrador mestre</SubmitButton>
    </form>
  );
}
