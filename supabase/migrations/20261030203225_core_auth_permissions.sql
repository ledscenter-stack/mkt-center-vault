-- MKT CENTER VAULT — núcleo: organizações, membros, papéis, convites, auditoria.
-- Regras críticas (limite de 3 mestres, auditoria imutável) ficam NO BANCO,
-- não apenas na interface.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

create type public.member_role as enum ('master', 'viewer');
create type public.record_status as enum ('active', 'inactive');

-- updated_at automático
create function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Organizações
-- ---------------------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger organizations_touch before update on public.organizations
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Perfis (1–1 com auth.users)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 120),
  email text not null check (email = lower(email)),
  status public.record_status not null default 'active',
  last_sign_in_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Membros e papéis
-- ---------------------------------------------------------------------------
create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.member_role not null,
  status public.record_status not null default 'active',
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, user_id)
);
create index organization_members_user_idx on public.organization_members (user_id);
create trigger organization_members_touch before update on public.organization_members
  for each row execute function private.touch_updated_at();

-- Limite de 3 administradores mestres ativos por organização.
-- Trava a linha da organização para que requisições simultâneas não furem o limite.
-- Também impede desativar/rebaixar o último mestre (a organização ficaria sem dono).
-- SECURITY DEFINER: a contagem enxerga todos os membros, independentemente do RLS de quem altera.
create function private.enforce_master_rules()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  active_masters int;
begin
  perform 1 from public.organizations where id = coalesce(new.organization_id, old.organization_id) for update;

  if tg_op in ('INSERT', 'UPDATE') and new.role = 'master' and new.status = 'active' then
    select count(*) into active_masters
      from public.organization_members
     where organization_id = new.organization_id
       and role = 'master' and status = 'active'
       and id <> new.id;
    if active_masters >= 3 then
      raise exception 'Limite de 3 administradores mestres atingido'
        using errcode = 'P0001', hint = 'master_limit';
    end if;
  end if;

  if tg_op in ('UPDATE', 'DELETE') and old.role = 'master' and old.status = 'active'
     and (tg_op = 'DELETE' or new.role <> 'master' or new.status <> 'active') then
    select count(*) into active_masters
      from public.organization_members
     where organization_id = old.organization_id
       and role = 'master' and status = 'active'
       and id <> old.id;
    if active_masters = 0 then
      raise exception 'A organização precisa de pelo menos um administrador mestre ativo'
        using errcode = 'P0001', hint = 'last_master';
    end if;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger organization_members_master_rules
  before insert or update or delete on public.organization_members
  for each row execute function private.enforce_master_rules();

-- ---------------------------------------------------------------------------
-- Convites (por link; token guardado apenas como hash SHA-256)
-- ---------------------------------------------------------------------------
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  email text not null check (email = lower(email)),
  role public.member_role not null,
  client_ids uuid[] not null default '{}',
  project_ids uuid[] not null default '{}',
  token_hash text not null unique check (char_length(token_hash) = 64),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_by uuid references auth.users (id) on delete set null,
  revoked_at timestamptz,
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index invitations_org_idx on public.invitations (organization_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Configurações de segurança por organização
-- ---------------------------------------------------------------------------
create table public.security_settings (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  vault_auto_lock_minutes int not null default 10 check (vault_auto_lock_minutes between 1 and 120),
  reveal_seconds int not null default 20 check (reveal_seconds between 5 and 300),
  clipboard_clear_seconds int not null default 30 check (clipboard_clear_seconds between 10 and 600),
  credential_review_days int not null default 180 check (credential_review_days between 30 and 730),
  require_mfa_for_masters boolean not null default false,
  updated_at timestamptz not null default now()
);
create trigger security_settings_touch before update on public.security_settings
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Auditoria: somente inserção. UPDATE/DELETE bloqueados por trigger
-- (vale até para o service_role, que ignora RLS mas não ignora triggers).
-- ---------------------------------------------------------------------------
create table public.audit_logs (
  id bigint generated always as identity primary key,
  organization_id uuid references public.organizations (id) on delete set null,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null check (action ~ '^[a-z_]+\.[a-z_]+$'),
  entity_type text,
  entity_id uuid,
  ip inet,
  user_agent text check (char_length(user_agent) <= 400),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_org_created_idx on public.audit_logs (organization_id, created_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_id, created_at desc);

create function private.audit_logs_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_logs é somente-inserção';
end;
$$;

create trigger audit_logs_no_update before update or delete on public.audit_logs
  for each row execute function private.audit_logs_immutable();
create trigger audit_logs_no_truncate before truncate on public.audit_logs
  for each statement execute function private.audit_logs_immutable();
