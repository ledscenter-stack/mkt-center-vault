"use client";

import { useActionState } from "react";
import Link from "next/link";
import { saveClient } from "@/server/record-actions";
import { Field, FormMessage, SelectField, SubmitButton, TextareaField } from "@/components/auth/form-fields";
import { Button } from "@/components/ui/button";
import type { ClientRow } from "@/server/queries";

export function ClientForm({ client, back = "/dashboard" }: { client?: ClientRow; back?: string }) {
  const [state, action] = useActionState(saveClient, {});
  const e = state.fieldErrors ?? {};
  const v = (k: keyof ClientRow) => (client?.[k] as string | null | undefined) ?? "";

  return (
    <form action={action} className="flex max-w-2xl flex-col gap-4" noValidate>
      {client && <input type="hidden" name="id" value={client.id} />}
      <input type="hidden" name="voltar" value={back} />
      <FormMessage ok={false} message={state.message} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome do projeto *" name="name" defaultValue={v("name")} errors={e.name} />
        <Field label="Empresa" name="company_name" defaultValue={v("company_name")} errors={e.company_name} />
        <Field
          label="CPF ou CNPJ"
          name="document"
          inputMode="numeric"
          defaultValue={v("document")}
          errors={e.document}
          hint="Opcional. Só números."
        />
        <Field label="Responsável" name="contact_name" defaultValue={v("contact_name")} errors={e.contact_name} />
        <Field label="E-mail" name="email" type="email" inputMode="email" defaultValue={v("email")} errors={e.email} />
        <Field label="Telefone" name="phone" type="tel" defaultValue={v("phone")} errors={e.phone} />
        <Field label="WhatsApp" name="whatsapp" type="tel" defaultValue={v("whatsapp")} errors={e.whatsapp} />
        <SelectField label="Status" name="status" defaultValue={client?.status ?? "active"}>
          <option value="active">Ativo</option>
          <option value="inactive">Inativo</option>
        </SelectField>
      </div>
      <Field label="Endereço" name="address" defaultValue={v("address")} errors={e.address} />
      <TextareaField label="Observações" name="notes" defaultValue={v("notes")} errors={e.notes} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button asChild variant="ghost" className="h-12 md:h-11">
          <Link href={back}>Cancelar</Link>
        </Button>
        <div className="sm:w-56">
          <SubmitButton>{client ? "Salvar alterações" : "Cadastrar cliente"}</SubmitButton>
        </div>
      </div>
    </form>
  );
}
