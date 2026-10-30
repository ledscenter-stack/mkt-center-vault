-- MKT CENTER VAULT — escopos de visualizador, funções de autorização,
-- políticas RLS, permissões (GRANTs) e RPCs administrativas.
--
-- Modelo:
--   master  → lê e escreve tudo da própria organização.
--   viewer  → só lê clientes/projetos concedidos em member_scopes; nunca escreve.
--   anon    → nenhum acesso a tabela alguma.

-- ---------------------------------------------------------------------------
-- Escopos do visualizador: um cliente inteiro OU um projeto específico
-- ---------------------------------------------------------------------------
create table public.member_scopes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  member_id uuid not null references public.organization_members (id) on delete cascade,
  client_id uuid,
  project_id uuid,
  created_at timestamptz not null default now(),
  check (num_nonnulls(client_id, project_id) = 1),
  unique nulls not distinct (member_id, client_id, project_id),
  foreign key (client_id, organization_id) references public.clients (id, organization_id) on delete cascade,
  foreign key (project_id, organization_id) references public.projects (id, organization_id) on delete cascade
);
create index member_scopes_member_idx on public.member_scopes (member_id);
create index member_scopes_client_idx on public.member_scopes (client_id);
create index member_scopes_project_idx on public.member_scopes (project_id);

-- ---------------------------------------------------------------------------
-- Funções de autorização (schema privado, não exposto pela API).
-- SECURITY DEFINER para ler organization_members sem recursão de RLS;
-- todas filtram por auth.uid(), então só respondem sobre o próprio usuário.
-- ---------------------------------------------------------------------------
create function private.is_member(p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organization_members m
     where m.organization_id = p_org and m.user_id = auth.uid() and m.status = 'active'
  );
$$;

create function private.is_master(p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organization_members m
     where m.organization_id = p_org and m.user_id = auth.uid()
       and m.status = 'active' and m.role = 'master'
  );
$$;

-- Acesso ao cliente inteiro (ativos, pagamentos): mestre ou escopo de cliente.
create function private.has_client_scope(p_client uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from public.clients c
      join public.organization_members m
        on m.organization_id = c.organization_id and m.user_id = auth.uid() and m.status = 'active'
     where c.id = p_client
       and (m.role = 'master'
            or exists (select 1 from public.member_scopes s where s.member_id = m.id and s.client_id = c.id))
  );
$$;

-- Ver o cadastro do cliente: escopo de cliente ou de algum projeto dele.
create function private.can_view_client(p_client uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.has_client_scope(p_client) or exists (
    select 1
      from public.projects p
      join public.member_scopes s on s.project_id = p.id
      join public.organization_members m on m.id = s.member_id
     where p.client_id = p_client and m.user_id = auth.uid() and m.status = 'active'
  );
$$;

create function private.can_view_project(p_project uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.projects p
     where p.id = p_project
       and (private.has_client_scope(p.client_id)
            or exists (
              select 1 from public.member_scopes s
                join public.organization_members m on m.id = s.member_id
               where s.project_id = p.id and m.user_id = auth.uid() and m.status = 'active'))
  );
$$;

create function private.can_view_credential(p_credential uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.credentials cr
     where cr.id = p_credential
       and (private.has_client_scope(cr.client_id)
            or exists (
              select 1 from public.project_credentials pc
                join public.member_scopes s on s.project_id = pc.project_id
                join public.organization_members m on m.id = s.member_id
               where pc.credential_id = cr.id and m.user_id = auth.uid() and m.status = 'active'))
  );
$$;

revoke all on all functions in schema private from public;
grant execute on function
  private.is_member(uuid), private.is_master(uuid), private.has_client_scope(uuid),
  private.can_view_client(uuid), private.can_view_project(uuid), private.can_view_credential(uuid)
  to authenticated;

-- ---------------------------------------------------------------------------
-- RLS ligado em TODAS as tabelas do schema público
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Organização, perfis, membros ---------------------------------------------
create policy "membros leem a organização" on public.organizations
  for select to authenticated using ((select private.is_member(id)));
create policy "mestres editam a organização" on public.organizations
  for update to authenticated
  using ((select private.is_master(id))) with check ((select private.is_master(id)));

create policy "perfil próprio ou mestre da mesma organização" on public.profiles
  for select to authenticated using (
    id = (select auth.uid())
    or exists (
      select 1 from public.organization_members m
       where m.user_id = profiles.id and (select private.is_master(m.organization_id))
    )
  );
create policy "usuário edita o próprio nome" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "ver a própria filiação; mestre vê todas" on public.organization_members
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_master(organization_id)));
create policy "mestres alteram membros" on public.organization_members
  for update to authenticated
  using ((select private.is_master(organization_id)))
  with check ((select private.is_master(organization_id)));
create policy "mestres removem membros" on public.organization_members
  for delete to authenticated using ((select private.is_master(organization_id)));

create policy "escopos: mestre ou o próprio membro" on public.member_scopes
  for select to authenticated using (
    (select private.is_master(organization_id))
    or exists (select 1 from public.organization_members m
                where m.id = member_scopes.member_id and m.user_id = (select auth.uid()))
  );

create policy "mestres leem convites" on public.invitations
  for select to authenticated using ((select private.is_master(organization_id)));
create policy "mestres criam convites" on public.invitations
  for insert to authenticated with check (
    (select private.is_master(organization_id)) and invited_by = (select auth.uid())
  );
create policy "mestres revogam convites" on public.invitations
  for update to authenticated
  using ((select private.is_master(organization_id)))
  with check ((select private.is_master(organization_id)));

create policy "membros leem configurações" on public.security_settings
  for select to authenticated using ((select private.is_member(organization_id)));
create policy "mestres alteram configurações" on public.security_settings
  for update to authenticated
  using ((select private.is_master(organization_id)))
  with check ((select private.is_master(organization_id)));

create policy "mestres leem auditoria" on public.audit_logs
  for select to authenticated using ((select private.is_master(organization_id)));

-- Leitura dos dados de negócio por escopo ----------------------------------
create policy "ver clientes autorizados" on public.clients
  for select to authenticated using ((select private.is_master(organization_id)) or (select private.can_view_client(id)));
create policy "ver projetos autorizados" on public.projects
  for select to authenticated using ((select private.is_master(organization_id)) or (select private.can_view_project(id)));
create policy "membros veem categorias" on public.credential_categories
  for select to authenticated using ((select private.is_member(organization_id)));
create policy "ver credenciais autorizadas" on public.credentials
  for select to authenticated using ((select private.is_master(organization_id)) or (select private.can_view_credential(id)));
create policy "ver vínculos autorizados" on public.project_credentials
  for select to authenticated using ((select private.is_master(organization_id)) or (select private.can_view_project(project_id)));
create policy "ver hospedagens autorizadas" on public.hosting_accounts
  for select to authenticated using ((select private.is_master(organization_id)) or (select private.has_client_scope(client_id)));
create policy "ver domínios autorizados" on public.domains
  for select to authenticated using ((select private.is_master(organization_id)) or (select private.has_client_scope(client_id)));
create policy "ver redes autorizadas" on public.social_accounts
  for select to authenticated using ((select private.is_master(organization_id)) or (select private.has_client_scope(client_id)));
create policy "ver GitHub autorizado" on public.github_accounts
  for select to authenticated using ((select private.is_master(organization_id)) or (select private.has_client_scope(client_id)));
create policy "membros veem categorias financeiras" on public.payment_categories
  for select to authenticated using ((select private.is_member(organization_id)));
create policy "ver recorrências autorizadas" on public.recurring_payments
  for select to authenticated using (
    (select private.is_master(organization_id))
    or (client_id is not null and (select private.has_client_scope(client_id)))
    or (project_id is not null and (select private.can_view_project(project_id)))
  );
create policy "ver pagamentos autorizados" on public.payments
  for select to authenticated using (
    (select private.is_master(organization_id))
    or (client_id is not null and (select private.has_client_scope(client_id)))
    or (project_id is not null and (select private.can_view_project(project_id)))
  );
create policy "notificações próprias" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "marcar notificação como lida" on public.notifications
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Escrita: somente mestres, em todas as tabelas de negócio -----------------
do $$
declare t text;
begin
  foreach t in array array[
    'clients', 'projects', 'credential_categories', 'credentials', 'project_credentials',
    'hosting_accounts', 'domains', 'social_accounts', 'github_accounts',
    'payment_categories', 'recurring_payments', 'payments', 'member_scopes'
  ] loop
    execute format(
      'create policy "mestres inserem" on public.%I for insert to authenticated
         with check ((select private.is_master(organization_id)))', t);
    execute format(
      'create policy "mestres alteram" on public.%I for update to authenticated
         using ((select private.is_master(organization_id)))
         with check ((select private.is_master(organization_id)))', t);
    execute format(
      'create policy "mestres excluem" on public.%I for delete to authenticated
         using ((select private.is_master(organization_id)))', t);
  end loop;
end $$;

-- Material de chaves ---------------------------------------------------------
-- Mestres leem as chaves públicas da organização para criar envelopes.
create policy "chave própria ou mestre da organização" on public.user_keys
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_master(organization_id)));
create policy "usuário cria a própria chave" on public.user_keys
  for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.is_member(organization_id)));
create policy "usuário troca a própria chave" on public.user_keys
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "recuperação própria" on public.recovery_keys
  for select to authenticated using (user_id = (select auth.uid()));
create policy "cria recuperação própria" on public.recovery_keys
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "troca recuperação própria" on public.recovery_keys
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "envelope próprio (com acesso) ou mestre" on public.credential_key_envelopes
  for select to authenticated using (
    (user_id = (select auth.uid()) and (select private.can_view_credential(credential_id)))
    or (select private.is_master(organization_id))
  );
create policy "mestres criam envelopes" on public.credential_key_envelopes
  for insert to authenticated with check (
    (select private.is_master(organization_id))
    and exists (select 1 from public.organization_members m
                 where m.user_id = credential_key_envelopes.user_id
                   and m.organization_id = credential_key_envelopes.organization_id)
  );
create policy "mestres removem envelopes" on public.credential_key_envelopes
  for delete to authenticated using ((select private.is_master(organization_id)));

-- ---------------------------------------------------------------------------
-- GRANTs explícitos. anon não acessa nada; authenticated só o necessário
-- (RLS decide as linhas). Colunas sensíveis de status/papel só via servidor.
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

grant select on public.organizations, public.profiles, public.organization_members,
  public.member_scopes, public.invitations, public.security_settings, public.audit_logs,
  public.notifications
  to authenticated;
grant update (name) on public.organizations to authenticated;
grant update (full_name) on public.profiles to authenticated;
grant update (role, status) on public.organization_members to authenticated;
grant delete on public.organization_members to authenticated;
grant insert (organization_id, email, role, client_ids, project_ids, token_hash, expires_at, invited_by)
  on public.invitations to authenticated;
grant update (revoked_at) on public.invitations to authenticated;
grant update (vault_auto_lock_minutes, reveal_seconds, clipboard_clear_seconds,
  credential_review_days, require_mfa_for_masters) on public.security_settings to authenticated;
grant update (read_at) on public.notifications to authenticated;

grant select, insert, update, delete on
  public.clients, public.projects, public.credential_categories, public.credentials,
  public.project_credentials, public.hosting_accounts, public.domains, public.social_accounts,
  public.github_accounts, public.payment_categories, public.recurring_payments, public.payments,
  public.member_scopes
  to authenticated;

grant select, insert, update on public.user_keys, public.recovery_keys to authenticated;
grant select, insert, delete on public.credential_key_envelopes to authenticated;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- ---------------------------------------------------------------------------
-- Padrões da organização (categorias)
-- ---------------------------------------------------------------------------
create function private.seed_organization_defaults(p_org uuid)
returns void language sql security definer set search_path = '' as $$
  insert into public.security_settings (organization_id) values (p_org)
    on conflict do nothing;

  insert into public.credential_categories (organization_id, "group", name, is_system)
  select p_org, g::public.category_group, n, true
    from (values
      ('social','Instagram'), ('social','Facebook'), ('social','Meta Business'),
      ('social','Gerenciador de Anúncios'), ('social','TikTok'), ('social','YouTube'),
      ('social','LinkedIn'), ('social','Pinterest'), ('social','X'), ('social','Outras redes'),
      ('site','WordPress'), ('site','Painel administrativo'), ('site','Elementor'),
      ('site','WooCommerce'), ('site','FTP/SFTP'), ('site','Banco de dados'),
      ('site','cPanel'), ('site','Outros painéis'),
      ('hosting','Hostinger'), ('hosting','Locaweb'), ('hosting','VPS'), ('hosting','Cloudflare'),
      ('hosting','Servidores'), ('hosting','Outros provedores'),
      ('domain','Registro.br'), ('domain','Outros registradores'), ('domain','DNS'),
      ('domain','Painel de domínio'),
      ('development','GitHub'), ('development','Organizações'), ('development','Repositórios'),
      ('development','Tokens de acesso'), ('development','APIs'),
      ('development','Serviços de integração')
    ) as d(g, n)
  on conflict do nothing;

  insert into public.payment_categories (organization_id, name, is_system)
  select p_org, n, true
    from unnest(array[
      'Hospedagem', 'Domínio', 'Servidor VPS', 'Google Workspace', 'Microsoft 365',
      'Plugins', 'Temas', 'Plataformas', 'Aplicativos', 'APIs', 'Ferramentas de marketing',
      'Certificados SSL', 'Serviços de terceiros', 'Outros'
    ]) as n
  on conflict do nothing;
$$;

-- ---------------------------------------------------------------------------
-- RPCs só para o servidor (service_role). Nunca expostas a usuários.
-- ---------------------------------------------------------------------------

-- Primeiro acesso: cria a organização e o 1º mestre. Recusa se já existir organização.
create function public.bootstrap_organization(
  p_org_name text, p_user_id uuid, p_full_name text, p_email text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid;
begin
  -- serializa chamadas concorrentes de instalação
  perform pg_advisory_xact_lock(hashtext('mcv.bootstrap'));
  if exists (select 1 from public.organizations) then
    raise exception 'Sistema já instalado' using errcode = 'P0001', hint = 'already_installed';
  end if;

  insert into public.organizations (name) values (p_org_name) returning id into v_org;
  insert into public.profiles (id, full_name, email) values (p_user_id, p_full_name, lower(p_email));
  insert into public.organization_members (organization_id, user_id, role)
    values (v_org, p_user_id, 'master');
  perform private.seed_organization_defaults(v_org);
  return v_org;
end;
$$;

-- Aceite de convite: valida token (hash), validade, e-mail; cria perfil, filiação e escopos.
create function public.accept_invitation(
  p_token_hash text, p_user_id uuid, p_full_name text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  inv public.invitations;
  v_email text;
  v_member uuid;
begin
  select * into inv from public.invitations where token_hash = p_token_hash for update;
  if not found or inv.revoked_at is not null or inv.accepted_at is not null or inv.expires_at < now() then
    raise exception 'Convite inválido ou expirado' using errcode = 'P0001', hint = 'invalid_invitation';
  end if;

  select lower(u.email) into v_email from auth.users u where u.id = p_user_id;
  if v_email is distinct from inv.email then
    raise exception 'E-mail diferente do convite' using errcode = 'P0001', hint = 'email_mismatch';
  end if;

  insert into public.profiles (id, full_name, email) values (p_user_id, p_full_name, v_email)
    on conflict (id) do update set full_name = excluded.full_name;

  insert into public.organization_members (organization_id, user_id, role, invited_by)
    values (inv.organization_id, p_user_id, inv.role, inv.invited_by)
    returning id into v_member;

  if inv.role = 'viewer' then
    insert into public.member_scopes (organization_id, member_id, client_id)
      select inv.organization_id, v_member, c from unnest(inv.client_ids) c;
    insert into public.member_scopes (organization_id, member_id, project_id)
      select inv.organization_id, v_member, p from unnest(inv.project_ids) p;
  end if;

  update public.invitations set accepted_at = now(), accepted_by = p_user_id where id = inv.id;
  return jsonb_build_object('organization_id', inv.organization_id, 'role', inv.role);
end;
$$;

revoke execute on function public.bootstrap_organization(text, uuid, text, text) from public, anon, authenticated;
revoke execute on function public.accept_invitation(text, uuid, text) from public, anon, authenticated;
grant execute on function public.bootstrap_organization(text, uuid, text, text) to service_role;
grant execute on function public.accept_invitation(text, uuid, text) to service_role;

-- ---------------------------------------------------------------------------
-- RPC para o navegador registrar eventos do cofre (revelar/copiar).
-- O ator é sempre auth.uid(); só ações do cofre; exige acesso à credencial.
-- ---------------------------------------------------------------------------
create function public.log_vault_event(
  p_action text, p_credential_id uuid default null, p_metadata jsonb default '{}'::jsonb
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid;
begin
  if auth.uid() is null then
    raise exception 'não autenticado';
  end if;
  if p_action not in ('vault.unlock', 'vault.lock', 'credential.view', 'credential.reveal',
                      'credential.copy_secret', 'credential.copy_username') then
    raise exception 'ação não permitida';
  end if;
  if pg_column_size(p_metadata) > 2000 then
    raise exception 'metadados grandes demais';
  end if;

  if p_credential_id is not null then
    if not private.can_view_credential(p_credential_id) then
      raise exception 'sem acesso à credencial';
    end if;
    select c.organization_id into v_org from public.credentials c where c.id = p_credential_id;
  else
    select m.organization_id into v_org from public.organization_members m
     where m.user_id = auth.uid() and m.status = 'active' limit 1;
    if v_org is null then
      raise exception 'sem organização';
    end if;
  end if;

  insert into public.audit_logs (organization_id, actor_id, action, entity_type, entity_id, metadata)
  values (v_org, auth.uid(), p_action,
          case when p_credential_id is null then null else 'credential' end,
          p_credential_id, coalesce(p_metadata, '{}'::jsonb));
end;
$$;

revoke execute on function public.log_vault_event(text, uuid, jsonb) from public, anon;
grant execute on function public.log_vault_event(text, uuid, jsonb) to authenticated;
