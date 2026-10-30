-- MKT CENTER VAULT — acesso por usuário + PIN de 6 dígitos.
--
-- O login deixa de ser e-mail/senha: cada pessoa escolhe o próprio usuário e digita
-- um PIN numérico. O PIN nunca chega ao Supabase Auth: o servidor do app confere o
-- hash (scrypt + pepper secreto) nesta tabela e só então abre a sessão.
-- O e-mail passa a ser opcional e serve apenas para recuperar o PIN.

-- Perfis: nome de usuário (login) e e-mail de recuperação opcional.
alter table public.profiles alter column email drop not null;
alter table public.profiles
  add column username text unique check (username ~ '^[a-z0-9._-]{2,32}$');

-- Convites por nome de usuário; e-mail opcional.
alter table public.invitations alter column email drop not null;
alter table public.invitations
  add column full_name text check (char_length(full_name) between 2 and 120),
  add column username text check (username ~ '^[a-z0-9._-]{2,32}$');

-- ---------------------------------------------------------------------------
-- Credenciais de acesso por PIN. Somente o servidor (service_role) lê/escreve:
-- RLS ligado, nenhuma política e nenhum GRANT para anon/authenticated.
-- ---------------------------------------------------------------------------
create table public.auth_pins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- "scrypt$N$r$p$salt$hash" (base64url). Nulo até o primeiro acesso.
  pin_hash text,
  pin_set_at timestamptz,
  -- Código de ativação de uso único para o primeiro acesso (mesmo formato de hash).
  activation_hash text,
  activation_expires_at timestamptz,
  failed_attempts int not null default 0 check (failed_attempts >= 0),
  lock_count int not null default 0 check (lock_count >= 0),
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);
create trigger auth_pins_touch before update on public.auth_pins
  for each row execute function private.touch_updated_at();

alter table public.auth_pins enable row level security;
revoke all on public.auth_pins from anon, authenticated;
grant all on public.auth_pins to service_role;

-- ---------------------------------------------------------------------------
-- Aceite de convite no novo modelo: a posse do link de uso único autoriza;
-- a pessoa define nome de usuário e PIN.
-- ---------------------------------------------------------------------------
drop function public.accept_invitation(text, uuid, text);

create function public.accept_invitation(
  p_token_hash text, p_user_id uuid, p_full_name text, p_username text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  inv public.invitations;
  v_member uuid;
begin
  select * into inv from public.invitations where token_hash = p_token_hash for update;
  if not found or inv.revoked_at is not null or inv.accepted_at is not null or inv.expires_at < now() then
    raise exception 'Convite inválido ou expirado' using errcode = 'P0001', hint = 'invalid_invitation';
  end if;

  insert into public.profiles (id, full_name, email, username)
    values (p_user_id, p_full_name, inv.email, lower(p_username));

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

revoke execute on function public.accept_invitation(text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.accept_invitation(text, uuid, text, text) to service_role;

-- Encerra todas as sessões (refresh tokens) de um usuário: usado ao desativar
-- alguém ou gerar novo código de ativação. Só o servidor pode chamar.
create function public.revoke_user_sessions(p_user_id uuid)
returns void
language sql security definer set search_path = '' as $$
  delete from auth.sessions where user_id = p_user_id;
$$;
revoke execute on function public.revoke_user_sessions(uuid) from public, anon, authenticated;
grant execute on function public.revoke_user_sessions(uuid) to service_role;

-- A instalação agora é feita uma única vez pelo script do servidor;
-- a função continua restrita ao service_role.
