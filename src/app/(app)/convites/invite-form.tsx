"use client";

import { useActionState } from "react";
import { createInvitation } from "@/server/member-actions";
import { Field, FormMessage, SubmitButton } from "@/components/auth/form-fields";
import { CopyLink } from "@/components/shared/copy-link";

type Option = { id: string; name: string };

export function InviteForm({
  clients,
  projects,
}: {
  clients: Option[];
  projects: (Option & { client_id: string })[];
}) {
  const [state, action] = useActionState(createInvitation, {});
  const clientName = new Map(clients.map((c) => [c.id, c.name]));

  return (
    <section className="flex flex-col gap-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/[0.06] md:p-5">
      <h2 className="text-[15px] font-semibold">Novo convite</h2>

      {state.ok && state.data?.link ? (
        <>
          <FormMessage ok message={state.message} />
          <CopyLink
            link={state.data.link}
            shareText="Seu convite para o Segurança Web MKTCenter (uso único):"
          />
        </>
      ) : (
        <form action={action} className="flex flex-col gap-4" noValidate>
          <FormMessage ok={false} message={state.message} />
          <Field label="Nome da pessoa" name="fullName" autoComplete="off" errors={state.fieldErrors?.fullName} />
          <Field
            label="Usuário (para entrar)"
            name="username"
            autoComplete="off"
            autoCapitalize="none"
            placeholder="ex.: joao.silva"
            errors={state.fieldErrors?.username}
          />
          <Field
            label="E-mail de recuperação (opcional)"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="off"
            errors={state.fieldErrors?.email}
          />
          <p className="-mt-1 text-xs text-muted-foreground">
            Convites criam <strong>visualizadores</strong>. Os 3 administradores mestres já estão
            cadastrados.
          </p>

          {(
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1.5 text-sm font-medium">O que a pessoa pode ver</legend>
              {clients.length === 0 ? (
                <p className="rounded-xl bg-muted px-3 py-3 text-xs text-muted-foreground">
                  Cadastre clientes primeiro (Fase 4). Visualizadores só enxergam clientes ou
                  projetos liberados aqui.
                </p>
              ) : (
                <div className="flex max-h-64 flex-col gap-1 overflow-y-auto rounded-xl border p-2">
                  {clients.map((c) => (
                    <CheckRow key={c.id} name="clientIds" value={c.id} label={c.name} hint="Cliente inteiro" />
                  ))}
                  {projects.map((p) => (
                    <CheckRow
                      key={p.id}
                      name="projectIds"
                      value={p.id}
                      label={p.name}
                      hint={`Projeto · ${clientName.get(p.client_id) ?? ""}`}
                    />
                  ))}
                </div>
              )}
            </fieldset>
          )}

          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Validade do link
            <select
              name="expiresInDays"
              defaultValue="7"
              className="h-12 rounded-xl border bg-card px-3 text-base md:h-11 md:text-sm"
            >
              <option value="1">1 dia</option>
              <option value="3">3 dias</option>
              <option value="7">7 dias</option>
              <option value="14">14 dias</option>
            </select>
          </label>

          <SubmitButton>Gerar link de convite</SubmitButton>
        </form>
      )}
    </section>
  );
}

function CheckRow({ name, value, label, hint }: { name: string; value: string; label: string; hint: string }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-muted">
      <input type="checkbox" name={name} value={value} className="size-4 accent-[var(--primary)]" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm">{label}</span>
        <span className="block truncate text-xs text-muted-foreground">{hint}</span>
      </span>
    </label>
  );
}
