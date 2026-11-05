"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import { saveCredential } from "@/server/record-actions";
import { Field, FormMessage, SelectField, SubmitButton, TextareaField } from "@/components/auth/form-fields";
import { Button } from "@/components/ui/button";
import { GROUP_LABEL, GROUP_ORDER, type CategoryGroup } from "@/lib/categories";
import { PasswordPolicyNotice } from "@/components/vault/password-policy-notice";

type Option = { id: string; name: string };
type CategoryOption = Option & { group: CategoryGroup };

export type CredentialFormValue = {
  id: string;
  client_id: string;
  category_id: string;
  service_name: string;
  access_url: string | null;
  username: string | null;
  login_email: string | null;
  status: "active" | "inactive";
  has_secret: boolean;
  has_recovery: boolean;
  has_notes: boolean;
};

export function CredentialForm({
  clients,
  categories,
  credential,
  presetClientId,
  allowedGroups,
  back,
}: {
  clients: Option[];
  categories: CategoryOption[];
  credential?: CredentialFormValue;
  presetClientId?: string;
  /** Só mostra categorias destes grupos (aba de origem). */
  allowedGroups?: CategoryGroup[];
  /** Página para onde voltar ao salvar/cancelar. */
  back: string;
}) {
  const [state, action] = useActionState(saveCredential, {});
  const lockedClient = clients.find((c) => c.id === (credential?.client_id ?? presetClientId));
  const e = state.fieldErrors ?? {};
  const isEdit = Boolean(credential);
  const keepHint = (has?: boolean) => (isEdit && has ? "Deixe em branco para manter o valor atual." : undefined);

  return (
    <form action={action} className="flex max-w-2xl flex-col gap-4" noValidate autoComplete="off">
      {credential && <input type="hidden" name="id" value={credential.id} />}
      <input type="hidden" name="voltar" value={back} />
      <FormMessage ok={false} message={state.message} />
      <PasswordPolicyNotice />

      <div className="grid gap-4 sm:grid-cols-2">
        {lockedClient ? (
          <div className="flex flex-col gap-1.5">
            <input type="hidden" name="client_id" value={lockedClient.id} />
            <span className="text-sm font-medium">Projeto</span>
            <span className="flex h-12 items-center rounded-xl bg-muted px-3 text-base font-medium md:h-11 md:text-sm">
              {lockedClient.name}
            </span>
          </div>
        ) : (
          <SelectField label="Projeto *" name="client_id" defaultValue="" errors={e.client_id}>
            <option value="" disabled>
              Escolha o projeto
            </option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </SelectField>
        )}
        <SelectField label="Tipo de acesso *" name="category_id" defaultValue={credential?.category_id ?? ""} errors={e.category_id}>
          <option value="" disabled>
            Escolha o tipo
          </option>
          {GROUP_ORDER.filter((g) => !allowedGroups || allowedGroups.includes(g)).map((g) => (
            <optgroup key={g} label={GROUP_LABEL[g]}>
              {categories
                .filter((c) => c.group === g)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </optgroup>
          ))}
        </SelectField>
        <Field
          label="Nome (para identificar) *"
          name="service_name"
          placeholder="ex.: Instagram oficial"
          defaultValue={credential?.service_name}
          errors={e.service_name}
        />
        <Field
          label="Endereço (link) de acesso"
          name="access_url"
          inputMode="url"
          placeholder="site.com.br/wp-admin"
          defaultValue={credential?.access_url ?? ""}
          errors={e.access_url}
        />
        <Field label="Usuário" name="username" autoCapitalize="none" defaultValue={credential?.username ?? ""} errors={e.username} />
        <Field
          label="E-mail de acesso"
          name="login_email"
          type="email"
          inputMode="email"
          defaultValue={credential?.login_email ?? ""}
          errors={e.login_email}
        />
      </div>

      <fieldset className="flex flex-col gap-4 rounded-2xl border border-primary/20 bg-accent/40 p-4">
        <legend className="flex items-center gap-1.5 px-1 text-sm font-semibold">
          <ShieldCheck className="size-4 text-primary" /> Dados protegidos (cifrados)
        </legend>
        <SecretInput
          label="Senha"
          name="secret"
          hint={keepHint(credential?.has_secret)}
          canClear={isEdit && credential?.has_secret}
          errors={e.secret}
        />
        <SecretInput
          label="Código ou informação de recuperação"
          name="recovery"
          hint={keepHint(credential?.has_recovery)}
          canClear={isEdit && credential?.has_recovery}
          errors={e.recovery}
        />
        <TextareaField
          label="Observações confidenciais"
          name="notes"
          placeholder={isEdit && credential?.has_notes ? "Deixe em branco para manter as observações atuais" : undefined}
          hint="Também ficam cifradas."
          errors={e.notes}
        />
        {isEdit && credential?.has_notes && <ClearCheckbox name="clear_notes" label="Apagar observações atuais" />}
      </fieldset>

      <SelectField label="Status" name="status" defaultValue={credential?.status ?? "active"}>
        <option value="active">Ativa</option>
        <option value="inactive">Inativa</option>
      </SelectField>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button asChild variant="ghost" className="h-12 md:h-11">
          <Link href={back}>
            Cancelar
          </Link>
        </Button>
        <div className="sm:w-56">
          <SubmitButton>{isEdit ? "Salvar alterações" : "Salvar credencial"}</SubmitButton>
        </div>
      </div>
    </form>
  );
}

function SecretInput({
  label,
  name,
  hint,
  canClear,
  errors,
}: {
  label: string;
  name: string;
  hint?: string;
  canClear?: boolean;
  errors?: string[];
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <Field
          label={label}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          hint={hint}
          errors={errors}
          className="[&_input]:pr-12"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? `Ocultar ${label.toLowerCase()}` : `Mostrar ${label.toLowerCase()}`}
          aria-pressed={visible}
          className="absolute top-[30px] right-1 grid size-10 place-items-center rounded-lg text-muted-foreground hover:text-foreground md:top-[27px] md:size-9"
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      {canClear && <ClearCheckbox name={`clear_${name}`} label={`Apagar ${label.toLowerCase()} atual`} />}
    </div>
  );
}

function ClearCheckbox({ name, label }: { name: string; label: string }) {
  return (
    <label className="flex min-h-11 items-center gap-2 text-sm text-muted-foreground">
      <input type="checkbox" name={name} className="size-5" /> {label}
    </label>
  );
}
