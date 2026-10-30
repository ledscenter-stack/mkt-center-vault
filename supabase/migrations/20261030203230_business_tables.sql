-- MKT CENTER VAULT — clientes, projetos, credenciais, ativos e financeiro.
-- Toda tabela carrega organization_id, e as chaves estrangeiras compostas
-- (id, organization_id) impedem ligar registros de organizações diferentes.

create type public.project_type as enum (
  'institutional_site', 'online_store', 'landing_page', 'app', 'erp',
  'news_portal', 'marketing', 'other'
);
create type public.project_status as enum ('planning', 'in_progress', 'live', 'paused', 'archived');
create type public.category_group as enum ('social', 'site', 'hosting', 'domain', 'development', 'other');
create type public.payment_status as enum ('paid', 'pending', 'overdue', 'cancelled');
create type public.periodicity as enum (
  'once', 'monthly', 'bimonthly', 'quarterly', 'semiannual', 'yearly', 'custom'
);
create type public.github_kind as enum ('account', 'organization', 'repository', 'token', 'api', 'integration');

-- ---------------------------------------------------------------------------
-- Clientes
-- ---------------------------------------------------------------------------
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  company_name text check (char_length(company_name) <= 160),
  document text check (document ~ '^[0-9]{11}$|^[0-9]{14}$'),
  contact_name text check (char_length(contact_name) <= 120),
  email text check (char_length(email) <= 254),
  phone text check (char_length(phone) <= 30),
  whatsapp text check (char_length(whatsapp) <= 30),
  address text check (char_length(address) <= 300),
  notes text check (char_length(notes) <= 4000),
  status public.record_status not null default 'active',
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id)
);
create index clients_org_name_idx on public.clients (organization_id, name);
create trigger clients_touch before update on public.clients
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Projetos
-- ---------------------------------------------------------------------------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  client_id uuid not null,
  name text not null check (char_length(name) between 1 and 160),
  type public.project_type not null default 'other',
  description text check (char_length(description) <= 4000),
  start_date date,
  status public.project_status not null default 'in_progress',
  owner_name text check (char_length(owner_name) <= 120),
  site_url text, staging_url text, admin_url text, repository_url text,
  hosting_url text, domain_url text, social_url text,
  notes text check (char_length(notes) <= 4000),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  foreign key (client_id, organization_id) references public.clients (id, organization_id) on delete restrict
);
create index projects_client_idx on public.projects (client_id);
create index projects_org_idx on public.projects (organization_id, name);
create trigger projects_touch before update on public.projects
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Categorias de credenciais (padrão + personalizadas)
-- ---------------------------------------------------------------------------
create table public.credential_categories (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  "group" public.category_group not null,
  name text not null check (char_length(name) between 1 and 80),
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  unique (organization_id, "group", name),
  unique (id, organization_id)
);

-- ---------------------------------------------------------------------------
-- Credenciais: metadados em claro (busca/filtro), segredos SÓ cifrados.
-- Os campos *_ciphertext seguem o formato "v1.<key_version>.<nonce>.<ct>"
-- produzido no navegador (ver docs/SEGURANCA.md). O banco nunca vê o texto puro.
-- ---------------------------------------------------------------------------
create table public.credentials (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  client_id uuid not null,
  category_id uuid not null,
  service_name text not null check (char_length(service_name) between 1 and 160),
  access_url text check (char_length(access_url) <= 2048),
  username text check (char_length(username) <= 254),
  login_email text check (char_length(login_email) <= 254),
  secret_ciphertext text check (secret_ciphertext ~ '^v[0-9]+\.[0-9]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$'),
  recovery_ciphertext text check (recovery_ciphertext ~ '^v[0-9]+\.[0-9]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$'),
  notes_ciphertext text check (notes_ciphertext ~ '^v[0-9]+\.[0-9]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$'),
  key_version int not null default 1 check (key_version > 0),
  status public.record_status not null default 'active',
  secret_changed_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  updated_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  foreign key (client_id, organization_id) references public.clients (id, organization_id) on delete restrict,
  foreign key (category_id, organization_id) references public.credential_categories (id, organization_id) on delete restrict
);
create index credentials_client_idx on public.credentials (client_id);
create index credentials_category_idx on public.credentials (category_id);
create index credentials_org_service_idx on public.credentials (organization_id, service_name);
create trigger credentials_touch before update on public.credentials
  for each row execute function private.touch_updated_at();

-- Projeto ↔ credencial (N–N, sem duplicar a credencial)
create table public.project_credentials (
  organization_id uuid not null,
  project_id uuid not null,
  credential_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (project_id, credential_id),
  foreign key (project_id, organization_id) references public.projects (id, organization_id) on delete cascade,
  foreign key (credential_id, organization_id) references public.credentials (id, organization_id) on delete cascade
);
create index project_credentials_credential_idx on public.project_credentials (credential_id);

-- ---------------------------------------------------------------------------
-- Ativos específicos. O segredo, quando houver, vive em credentials.
-- ---------------------------------------------------------------------------
create table public.hosting_accounts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  client_id uuid not null,
  credential_id uuid,
  provider text not null check (char_length(provider) between 1 and 120),
  plan text check (char_length(plan) <= 120),
  domain_name text check (char_length(domain_name) <= 253),
  server text check (char_length(server) <= 253),
  panel_url text check (char_length(panel_url) <= 2048),
  monthly_cents bigint check (monthly_cents >= 0),
  contracted_on date,
  next_due_on date,
  status public.record_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (client_id, organization_id) references public.clients (id, organization_id) on delete restrict,
  foreign key (credential_id, organization_id) references public.credentials (id, organization_id) on delete set null (credential_id)
);
create index hosting_accounts_client_idx on public.hosting_accounts (client_id);
create index hosting_accounts_due_idx on public.hosting_accounts (organization_id, next_due_on);
create trigger hosting_accounts_touch before update on public.hosting_accounts
  for each row execute function private.touch_updated_at();

create table public.domains (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  client_id uuid not null,
  credential_id uuid,
  name text not null check (name ~ '^[a-z0-9.-]+\.[a-z]{2,}$'),
  registrar text check (char_length(registrar) <= 120),
  panel_url text check (char_length(panel_url) <= 2048),
  registered_on date,
  renews_on date,
  yearly_cents bigint check (yearly_cents >= 0),
  dns text check (char_length(dns) <= 2000),
  status public.record_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name),
  foreign key (client_id, organization_id) references public.clients (id, organization_id) on delete restrict,
  foreign key (credential_id, organization_id) references public.credentials (id, organization_id) on delete set null (credential_id)
);
create index domains_client_idx on public.domains (client_id);
create index domains_renew_idx on public.domains (organization_id, renews_on);
create trigger domains_touch before update on public.domains
  for each row execute function private.touch_updated_at();

create table public.social_accounts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  client_id uuid not null,
  credential_id uuid,
  platform text not null check (char_length(platform) between 1 and 60),
  handle text check (char_length(handle) <= 120),
  profile_url text check (char_length(profile_url) <= 2048),
  status public.record_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (client_id, organization_id) references public.clients (id, organization_id) on delete restrict,
  foreign key (credential_id, organization_id) references public.credentials (id, organization_id) on delete set null (credential_id)
);
create index social_accounts_client_idx on public.social_accounts (client_id);
create trigger social_accounts_touch before update on public.social_accounts
  for each row execute function private.touch_updated_at();

create table public.github_accounts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  client_id uuid not null,
  credential_id uuid,
  kind public.github_kind not null default 'account',
  name text not null check (char_length(name) between 1 and 160),
  url text check (char_length(url) <= 2048),
  status public.record_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (client_id, organization_id) references public.clients (id, organization_id) on delete restrict,
  foreign key (credential_id, organization_id) references public.credentials (id, organization_id) on delete set null (credential_id)
);
create index github_accounts_client_idx on public.github_accounts (client_id);
create trigger github_accounts_touch before update on public.github_accounts
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Financeiro (valores sempre em centavos)
-- ---------------------------------------------------------------------------
create table public.payment_categories (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  unique (organization_id, name),
  unique (id, organization_id)
);

create table public.recurring_payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  client_id uuid,
  project_id uuid,
  category_id uuid not null,
  description text not null check (char_length(description) between 1 and 200),
  supplier text check (char_length(supplier) <= 120),
  amount_cents bigint not null check (amount_cents >= 0),
  currency char(3) not null default 'BRL' check (currency ~ '^[A-Z]{3}$'),
  periodicity public.periodicity not null,
  custom_interval_days int check (custom_interval_days between 1 and 3650),
  contracted_on date,
  next_due_on date not null,
  payment_method text check (char_length(payment_method) <= 60),
  status public.record_status not null default 'active',
  notes text check (char_length(notes) <= 2000),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  check (periodicity <> 'once'),
  check ((periodicity = 'custom') = (custom_interval_days is not null)),
  foreign key (client_id, organization_id) references public.clients (id, organization_id) on delete restrict,
  foreign key (project_id, organization_id) references public.projects (id, organization_id) on delete set null (project_id),
  foreign key (category_id, organization_id) references public.payment_categories (id, organization_id) on delete restrict
);
create index recurring_payments_due_idx on public.recurring_payments (organization_id, next_due_on);
create trigger recurring_payments_touch before update on public.recurring_payments
  for each row execute function private.touch_updated_at();

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  recurring_payment_id uuid,
  client_id uuid,
  project_id uuid,
  category_id uuid not null,
  description text not null check (char_length(description) between 1 and 200),
  supplier text check (char_length(supplier) <= 120),
  amount_cents bigint not null check (amount_cents >= 0),
  currency char(3) not null default 'BRL' check (currency ~ '^[A-Z]{3}$'),
  periodicity public.periodicity not null default 'once',
  contracted_on date,
  due_on date not null,
  paid_on date,
  payment_method text check (char_length(payment_method) <= 60),
  status public.payment_status not null default 'pending',
  notes text check (char_length(notes) <= 2000),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Nunca "pago" sem data de pagamento confirmada.
  check ((status = 'paid') = (paid_on is not null)),
  -- Uma única cobrança por vencimento de cada recorrência.
  unique (recurring_payment_id, due_on),
  foreign key (recurring_payment_id, organization_id) references public.recurring_payments (id, organization_id) on delete set null (recurring_payment_id),
  foreign key (client_id, organization_id) references public.clients (id, organization_id) on delete restrict,
  foreign key (project_id, organization_id) references public.projects (id, organization_id) on delete set null (project_id),
  foreign key (category_id, organization_id) references public.payment_categories (id, organization_id) on delete restrict
);
create index payments_org_due_idx on public.payments (organization_id, due_on);
create index payments_client_idx on public.payments (client_id);
create index payments_project_idx on public.payments (project_id);
create trigger payments_touch before update on public.payments
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Notificações por usuário
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (char_length(kind) <= 60),
  title text not null check (char_length(title) <= 200),
  body text check (char_length(body) <= 2000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
