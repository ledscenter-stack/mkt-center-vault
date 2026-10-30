-- MKT CENTER VAULT — material de chaves do cofre (conhecimento zero).
-- Nada aqui é legível pelo servidor: a chave privada é cifrada no navegador com
-- uma KEK derivada por Argon2id da senha do cofre (ou da chave de recuperação).

create table public.user_keys (
  user_id uuid primary key references auth.users (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  -- Chave pública ECDH P-256 em JWK (pública por definição).
  public_key jsonb not null check (public_key ? 'kty' and public_key ? 'crv' and not public_key ? 'd'),
  -- Chave privada cifrada (AES-256-GCM sob a KEK) no formato versionado.
  encrypted_private_key text not null check (encrypted_private_key ~ '^v[0-9]+\.'),
  -- Parâmetros do Argon2id + salt individual (base64url).
  kdf jsonb not null check (kdf ? 'algorithm' and kdf ? 'salt'),
  key_version int not null default 1 check (key_version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index user_keys_org_idx on public.user_keys (organization_id);
create trigger user_keys_touch before update on public.user_keys
  for each row execute function private.touch_updated_at();

-- Segunda cópia da chave privada, cifrada pela chave de recuperação
-- (a chave de recuperação em si nunca é armazenada).
create table public.recovery_keys (
  user_id uuid primary key references auth.users (id) on delete cascade,
  encrypted_private_key text not null check (encrypted_private_key ~ '^v[0-9]+\.'),
  kdf jsonb not null check (kdf ? 'algorithm'),
  created_at timestamptz not null default now()
);

-- A DEK de cada credencial, embrulhada para cada usuário autorizado.
create table public.credential_key_envelopes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  credential_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  key_version int not null check (key_version > 0),
  -- ECDH efêmero + HKDF-SHA-256 + AES-GCM (ver docs/SEGURANCA.md).
  ephemeral_public_key jsonb not null check (not ephemeral_public_key ? 'd'),
  wrapped_key text not null check (wrapped_key ~ '^v[0-9]+\.'),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (credential_id, user_id, key_version),
  foreign key (credential_id, organization_id) references public.credentials (id, organization_id) on delete cascade
);
create index credential_key_envelopes_user_idx on public.credential_key_envelopes (user_id);
