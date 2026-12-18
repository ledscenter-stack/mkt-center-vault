# Segurança Web MKTCenter em PHP + MySQL — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reescrever o app Next.js + Supabase `mkt-center-vault` em PHP puro + MySQL, com paridade de telas e visual, para rodar inteiro no plano "Site PHP/HTML" da Hostinger.

**Architecture:** Front controller `index.php` + roteador próprio; controllers finos que chamam serviços (`Db`, `Auth`, `Authz`, `VaultCrypto`, `PinCrypto`, `Audit`, `MediaStore`); views PHP com escape obrigatório reaproveitando o CSS Tailwind já compilado do app atual. Toda autorização (antes RLS) centralizada em `Authz` e aplicada no SQL das listagens. Dados migrados uma vez do Supabase por um script de linha de comando.

**Tech Stack:** PHP 8.3 (sem Composer), PDO MySQL/MariaDB (InnoDB, utf8mb4), openssl (AES-256-GCM), sodium (Argon2id), curl (só no script de migração), ZipArchive, JS puro.

**Spec:** `docs/superpowers/specs/2026-11-29-reescrita-php-design.md`
**Código de referência (paridade):** `E:\Projetos Mktcenter\mkt-center-vault-main` (Next.js). Cada task cita os arquivos `src/...` a portar; comportamento, textos e validações vêm de lá.

## Global Constraints

- PHP ≥ 8.2 em produção (dev: 8.3); nenhuma dependência externa (sem Composer/npm em produção).
- MySQL/MariaDB InnoDB, `utf8mb4_unicode_ci`; IDs `CHAR(36)` UUID; datas `DATETIME(6)` em UTC; `jsonb`→`JSON`; `inet`→`VARCHAR(45)`; arrays `uuid[]`→`JSON`.
- Segredos só em `config.local.php` fora de `public_html`: `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`, `AUTH_PEPPER` (≥32 chars), `VAULT_KEYS` (`"<id>:<base64 32 bytes>,..."`, atual id `2`), `APP_URL`, `STORAGE_DIR`, `SESSION_DIR` (opcional).
- Cofre: AES-256-GCM, nonce 12 bytes, AAD `mcv:v1|<org>|<credencial>|<campo>`, formato `v1.<keyId>.<nonce b64url>.<cipher+tag b64url>`, campos `secret|recovery|notes`.
- PIN: exatamente 6 dígitos, sem repetição total nem sequência ±1; hash = Argon2id (`sodium_crypto_pwhash_str`, OPSLIMIT/MEMLIMIT `INTERACTIVE`) sobre `HMAC-SHA256(AUTH_PEPPER, "<purpose>:<segredo>")` binário em base64; `purpose` ∈ `pin|activation`; hash prefixado `argon2id$`. Hashes `scrypt$` = sem PIN.
- Bloqueio: 5 erros seguidos → 15 min × 2^lock_count, teto 24 h; contador compartilhado login/cofre.
- Máximo 3 mestres ativos por organização; nunca 0.
- `audit_logs` somente-inserção; ações no formato `^[a-z_]+\.[a-z_]+$`.
- Cabeçalhos em toda resposta: os 7 de `next.config.ts` + CSP com nonce (de `src/proxy.ts`, sem domínio do Supabase).
- Toda saída HTML via `e()` (htmlspecialchars ENT_QUOTES|ENT_SUBSTITUTE, UTF-8); toda SQL preparada; todo POST com CSRF + `Origin` igual a `APP_URL`.
- Textos de interface em português, idênticos aos do app atual.
- Somente `/index.php` e `/assets/*` respondem pelo navegador; todo o resto 403/404.

## Review Focus

- **Visualizador acessando por URL direta** um cliente/credencial/arquivo fora do escopo → 404 (nunca 403 que revele existência, nunca o dado). Testes na Task 5 e na Task 11.
- **Sessão de usuário desativado ou com acesso redefinido** continua aberta em outro navegador → próxima requisição cai para `/login`. Teste na Task 4.
- **Dois mestres promovendo/desativando ao mesmo tempo** (limite de 3 / último mestre) → regra mantida. Teste na Task 5 (transação com `FOR UPDATE`).
- **Arquivo do mídia kit com nome malicioso** (`../`, `.php`, tipo falso) → rejeitado; nada executável dentro de `STORAGE_DIR`. Teste na Task 11.
- **Chave do cofre ausente/errada para uma cifra antiga** (`keyId` 1) → mensagem "Não foi possível abrir este segredo (dado inválido ou chave ausente)." sem erro 500. Teste na Task 3.

---

### Task 1: Ambiente de desenvolvimento, esqueleto e roteador

**Files:**
- Create: `tools/dev/setup.ps1` (baixa PHP 8.3 NTS x64 zip e MariaDB 11 zip para `E:\Projetos Mktcenter\.dev-tools\`, habilita no `php.ini`: `pdo_mysql, openssl, sodium, curl, mbstring, fileinfo, zip`; inicializa datadir do MariaDB)
- Create: `tools/dev/start.ps1` (sobe MariaDB na porta 3307 e `php -S 127.0.0.1:8080 tools/dev/router.php`)
- Create: `tools/dev/router.php` (emula o `.htaccess`: serve `/assets/*`, 404 para caminhos de pastas privadas, resto → `index.php`)
- Create: `.htaccess`, `app/.htaccess`, `database/.htaccess`, `tools/.htaccess`, `tests/.htaccess`, `docs/.htaccess` (`Require all denied`)
- Create: `index.php`, `app/bootstrap.php`, `app/Config.php`, `app/Router.php`, `app/Http/Response.php`, `app/Http/Request.php`
- Create: `tests/run.php` (runner mínimo: carrega `tests/*Test.php`, funções `test_*`, `assert_same()`, `assert_true()`, `assert_throws()`; exit 1 se falhar)
- Create: `.gitignore` (`config.local.php`, `/storage/`, `/sessions/`, `*.sql.gz`, `dump-*.json`)
- Test: `tests/RouterTest.php`, `tests/ConfigTest.php`

**Interfaces:**
- Produces: `Config::get(string $key): string` (lança `RuntimeException` se faltar), `Config::load(string $path): void`; `Router::get|post(string $pattern, callable $handler)`, padrões com `{id}`/`{slug}`/`{token}`; `Router::dispatch(Request): Response`; `Request::method()`, `path()`, `input(string)`, `file(string)`, `ip()`, `header(string)`; `Response::html(string,int)`, `redirect(string)`, `json(array,int)`, `file(string $path,string $mime,string $downloadName=null)`.
- `.htaccess` raiz: força HTTPS; `RewriteRule ^assets/ - [L]`; nega `^(app|database|tools|tests|docs|\.git)` e arquivos ocultos; resto → `index.php`.

- [ ] **Step 1:** Rodar `tools/dev/setup.ps1`; conferir `php -v` (8.3) e `php -m` com os 7 módulos.
- [ ] **Step 2: Testes que falham** — `test_router_matches_param` (`/projetos/{slug}` com `/projetos/radio` → handler recebe `['slug'=>'radio']`), `test_router_404`, `test_router_method_not_allowed_is_404`, `test_config_missing_key_throws`, `test_config_locates_file_above_webroot`.
- [ ] **Step 3:** `php tests/run.php` → FAIL.
- [ ] **Step 4:** Implementar `Config`, `Router`, `Request`, `Response`, `index.php` (carrega config de `CONFIG_PATH` env ou `dirname(__DIR__).'/private/config.local.php'` ou `dirname(__DIR__).'/config.local.php'`).
- [ ] **Step 5:** `php tests/run.php` → PASS; `start.ps1`, `curl http://127.0.0.1:8080/app/Config.php` → 404 e `/` → 200.
- [ ] **Step 6:** Commit `feat: esqueleto PHP, roteador e ambiente local`.

### Task 2: Banco MySQL — esquema, migrador e acesso

**Files:**
- Create: `database/migrations/001_schema.sql`, `app/Db.php`, `tools/db-migrate.php`
- Test: `tests/DbTest.php`, `tests/SchemaTest.php`

Tabelas (traduzidas de `supabase/migrations/*.sql` do app atual, com as colunas de `pin_access.sql`): `organizations`, `users` (= `profiles` + `session_version INT NOT NULL DEFAULT 1`; colunas `id, full_name, email NULL, username UNIQUE, status, last_sign_in_at, created_at, updated_at`), `organization_members`, `member_scopes` (`client_id`/`project_id` exclusivos via CHECK), `invitations` (`client_ids JSON`, `project_ids JSON`, `full_name`, `username`), `security_settings`, `audit_logs` (`id BIGINT AUTO_INCREMENT`, `metadata JSON`), `clients`, `projects`, `credential_categories` (coluna `group` entre crases), `credentials`, `project_credentials`, `payment_categories`, `auth_pins`, `media_files` (`id, organization_id, client_id, category, path UNIQUE, original_name, mime, size_bytes, uploaded_by, created_at`), `login_attempts` (`ip, attempted_at`, índice), `schema_migrations`. Enums `member_role('master','viewer')`, `record_status('active','inactive')` e os de `business_tables.sql`. FKs com as mesmas ações `ON DELETE`. Triggers `audit_logs_no_update` / `audit_logs_no_delete` com `SIGNAL SQLSTATE '45000'`.

**Interfaces:**
- Produces: `Db::pdo(): PDO` (ERRMODE_EXCEPTION, EMULATE_PREPARES false, `SET time_zone='+00:00'`), `Db::one(string $sql, array $p=[]): ?array`, `Db::all(...)`: array, `Db::exec(...)`: int, `Db::tx(callable $fn): mixed`, `Db::uuid(): string` (v4).
- `tools/db-migrate.php` aplica `database/migrations/*.sql` em ordem, registrando em `schema_migrations`.

- [ ] **Step 1: Testes que falham** — `test_uuid_v4_format`, `test_tx_rolls_back_on_exception`, `test_audit_logs_update_is_rejected`, `test_audit_logs_delete_is_rejected`, `test_member_scope_requires_exactly_one_target`, `test_username_format_check` (`'Ab C'` rejeitado).
- [ ] **Step 2:** `php tests/run.php` → FAIL.
- [ ] **Step 3:** Escrever `001_schema.sql`, `Db`, `db-migrate.php`; testes usam banco `mcv_test` recriado pelo runner.
- [ ] **Step 4:** `php tools/db-migrate.php` no banco de dev e `php tests/run.php` → PASS.
- [ ] **Step 5:** Commit `feat: esquema MySQL e camada de banco`.

### Task 3: Criptografia — cofre e PIN

**Files:**
- Create: `app/Security/VaultCrypto.php`, `app/Security/PinCrypto.php`, `tests/fixtures/vault-node.json` (gerado uma vez com o `src/lib/vault-crypto.ts` atual: chave de teste, contexto e texto cifrado)
- Port: `src/lib/vault-crypto.ts`, `src/lib/pin-crypto.ts`
- Test: `tests/VaultCryptoTest.php`, `tests/PinCryptoTest.php`

**Interfaces:**
- Produces: `VaultCrypto::encrypt(string $plain, string $orgId, string $credId, string $field): string`; `VaultCrypto::decrypt(string $token, string $orgId, string $credId, string $field): string` (lança `VaultException`); `PinCrypto::hash(string $secret, string $purpose): string`; `PinCrypto::verify(string $secret, ?string $stored, string $purpose): bool`; `PinCrypto::problem(string $pin): ?string` (mensagens idênticas a `pinProblem`); `PinCrypto::activationCode(): string` (8 dígitos); `PinCrypto::nextLock(int $failed, int $lockCount, ?DateTimeImmutable $now=null): array{failed:int,lockCount:int,lockedUntil:?DateTimeImmutable}`; `PinCrypto::isLocked(?DateTimeImmutable $until): bool`.

- [ ] **Step 1: Testes que falham** — `test_decrypts_node_fixture` (decifra o texto da fixture para o valor esperado), `test_roundtrip`, `test_aad_mismatch_fails` (outro credId → exceção), `test_unknown_key_id_throws_vault_exception` (token com keyId 1 e `VAULT_KEYS="2:..."`), `test_malformed_vault_keys_throws`, `test_pin_verify_true_false`, `test_scrypt_hash_is_not_verified`, `test_pin_problem_messages` (`'12345'`→"O PIN deve ter exatamente 6 números", `'111111'`→"Evite repetir o mesmo número", `'123456'`/`'654321'`→"Evite sequências como 123456", `'482913'`→null), `test_next_lock` (4º erro sem bloqueio; 5º → 15 min, lockCount 1; com lockCount 7 → 24 h).
- [ ] **Step 2:** `php tests/run.php` → FAIL.
- [ ] **Step 3:** Implementar as duas classes.
- [ ] **Step 4:** `php tests/run.php` → PASS.
- [ ] **Step 5:** Commit `feat: criptografia do cofre e do PIN`.

### Task 4: Segurança HTTP, sessão e CSRF

**Files:**
- Create: `app/Security/Headers.php`, `app/Security/Csrf.php`, `app/Security/Session.php`, `app/Security/RateLimit.php`, `app/View.php` (com `e()`)
- Port: `next.config.ts` (headers), `src/proxy.ts` (CSP), `src/lib/supabase/proxy.ts` (rotas públicas e redirecionamentos), `src/server/session.ts`
- Test: `tests/SecurityTest.php`, `tests/SessionTest.php`

**Interfaces:**
- Produces: `Headers::apply(Response $r, string $nonce): void`; `Csp::nonce(): string` (por requisição); `Csrf::token(): string`, `Csrf::check(Request): void` (lança `HttpException(403)`; também valida `Origin`); `Session::start(): void` (nome `mcv_session`, HttpOnly, Secure fora de localhost, SameSite=Lax, `SESSION_DIR` se configurado); `Session::login(string $userId): void` (regenera id, grava `user_id` e `session_version`); `Session::current(): ?array{userId,fullName,username,email,role,organizationId,organizationName}` (relê `users`+`organization_members` ativos e compara `session_version`; se não bate → logout e null); `Session::requireUser(): array` (redireciona `/auth/sair?motivo=sem-acesso`); `Session::requireMaster(): array` (não mestre → `/dashboard`); `Session::bumpVersion(string $userId): void`; `Session::logout(): void`; `RateLimit::hit(string $ip): bool` (máx. 20 tentativas de PIN por IP em 15 min); `View::render(string $template, array $data): string`; `e(?string): string`.
- Rotas públicas: `/login`, `/convite/*`, `/auth/*`, `/manifest.webmanifest`, `/assets/*`. Sem sessão em rota privada → `/login?next=<path>` (sem `next` para `/` e `/dashboard`); com sessão em `/login` → `/dashboard`.

- [ ] **Step 1: Testes que falham** — `test_headers_present` (7 cabeçalhos + CSP com o nonce), `test_csrf_rejects_missing_and_wrong_origin`, `test_escape`, `test_session_dropped_when_version_changes`, `test_session_dropped_when_member_inactive`, `test_rate_limit_blocks_21st`.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: cabeçalhos, sessão, CSRF e limite por IP`.

### Task 5: Autorização, regras de membros e auditoria

**Files:**
- Create: `app/Authz.php`, `app/Members.php`, `app/Audit.php`
- Port: `supabase/migrations/20261030203238_row_level_security.sql` (funções e políticas), `enforce_master_rules` (`core_auth_permissions.sql`), `src/server/audit.ts`
- Test: `tests/AuthzTest.php`, `tests/MembersTest.php`, `tests/AuditTest.php`

**Interfaces:**
- Produces: `Authz::isMaster(array $s): bool`; `Authz::canViewClient(array $s, string $clientId): bool`; `canViewProject`; `canViewCredential`; `Authz::clientFilterSql(array $s, string $alias): array{0:string,1:array}` e `credentialFilterSql(...)` (fragmentos `WHERE` para listagens); `Authz::assertMaster(array $s): void` (lança `HttpException(404)`); `Members::setStatus(string $memberId, string $status, array $actor): void`; `Members::setRole(...)`; ambos em `Db::tx` com `SELECT … FROM organizations … FOR UPDATE` e as mensagens "Limite de 3 administradores mestres atingido" / "A organização precisa de pelo menos um administrador mestre ativo"; `Audit::log(string $action, ?string $actorId, ?string $orgId, ?string $entityType=null, ?string $entityId=null, array $metadata=[]): void` (grava IP do primeiro `X-Forwarded-For` ou `REMOTE_ADDR`, user agent ≤400).
- Regras (iguais ao RLS): mestre vê tudo da organização; visualizador vê cliente com escopo de cliente **ou** com escopo em projeto desse cliente; projeto com escopo no cliente ou no projeto; credencial com escopo no cliente ou ligada (`project_credentials`) a projeto com escopo. Escrita (clientes, credenciais, projetos, convites, membros, mídia) só mestre.

- [ ] **Step 1: Testes que falham** — matriz: mestre vê A e B; visualizador com escopo de cliente A vê A, não B; com escopo de projeto P (cliente B) vê B e P, vê credencial ligada a P, não vê outra credencial de B; sem escopo não vê nada; membro inativo não vê nada; `test_fourth_master_rejected`; `test_last_master_cannot_be_deactivated`; `test_audit_log_writes_row`; `test_filter_sql_matches_can_view` (listagem filtrada = itens com `canView*` true).
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: autorização, regras de mestres e auditoria`.

### Task 6: Migração dos dados do Supabase

**Files:**
- Create: `tools/migrar-do-supabase.php` (CLI; lê `SUPABASE_URL` e `SUPABASE_SECRET_KEY` de argumentos/variáveis, nunca grava no repo)
- Test: `tests/MigrationTransformTest.php`

**Interfaces:**
- Consumes: esquema da Task 2.
- Produces: `php tools/migrar-do-supabase.php --out=<pasta fora do repo>` gera `dump-supabase-<data>.json` (todas as 24 tabelas, paginado de 1000 em 1000), `import.sql` (só as tabelas do esquema MySQL; `profiles`→`users`; timestamps convertidos para UTC `Y-m-d H:i:s.u`; arrays→JSON; `auth.users` não é migrado) e `storage/<caminho>` (todos os objetos do bucket `midia-kit`, recursivo) + linhas de `media_files`.
- Função pura testável: `MigrationTransform::row(string $table, array $row): ?array`.

- [ ] **Step 1: Testes que falham** — `test_profile_becomes_user`, `test_timestamp_to_utc`, `test_array_to_json`, `test_unused_table_returns_null` (ex.: `payments`), `test_sql_values_escaped` (aspas e barra invertida).
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS.
- [ ] **Step 5:** Rodar contra o Supabase real para `E:\Projetos Mktcenter\migracao\`; importar `import.sql` no MariaDB local; conferir contagens: organizations 1, users 3, organization_members 3, security_settings 1, clients 3, credential_categories 35, credentials 8, payment_categories 14, auth_pins 3, audit_logs 82; arquivos = objetos do bucket.
- [ ] **Step 6:** Commit `feat: script de migração do Supabase`.

### Task 7: Layout, visual e front-end base

**Files:**
- Create: `assets/app.css` (CSS do Tailwind compilado do app atual, extraído de `npm run build` em `.next/static/**/*.css`), `assets/fonts/*`, `assets/brand/*`, `assets/icons/*.svg`, `assets/app.js` (tema, acessibilidade, menus, diálogos, campo de PIN, revelar/copiar, envio de arquivos — módulos pequenos, sem framework)
- Create: `app/Views/layout/app.php`, `layout/auth.php`, `partials/{sidebar,topbar,bottom-nav,user-menu,page-header,theme-toggle,a11y-menu,icon}.php`, `app/Nav.php`, `app/Projects.php`
- Port: `src/app/layout.tsx`, `src/app/(app)/layout.tsx`, `src/app/(auth)/layout.tsx`, `src/components/layout/*`, `src/components/auth/auth-shell.tsx`, `src/components/brand/logo.tsx`, `src/lib/a11y.ts`, `src/config/navigation.ts`, `src/config/featured.ts`, `src/components/projects/project-theme.tsx`, `public/*`
- Test: `tests/LayoutTest.php`

**Interfaces:**
- Produces: `View::layout('app', $data)` com `$session`, `$title`, `$project` opcional (aplica as variáveis CSS do tema do projeto); `Projects::all(): array`, `Projects::bySlug(string): ?array`, `Projects::byClient(string): ?array` (mesmos dados de `featured.ts`); `Nav::sections(string $role): array`; `icon(string $name, string $class=''): string`.

- [ ] **Step 1: Testes que falham** — `test_nav_hides_admin_for_viewer`, `test_project_theme_vars_rendered`, `test_layout_has_nonce_on_scripts`.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS.
- [ ] **Step 5:** Comparação visual: screenshot do layout PHP e do app Next local lado a lado (claro e escuro, desktop 1280 e celular 390) — diferenças só de conteúdo.
- [ ] **Step 6:** Commit `feat: layout e visual base`.

### Task 8: Login, primeiro acesso e saída

**Files:**
- Create: `app/Controllers/LoginController.php`, `app/Services/PinAuth.php`, `app/Views/auth/login.php`
- Port: `src/app/(auth)/login/*`, `src/server/auth-actions.ts` (`loginWithPin`, `createFirstPin`, `signOut`), `src/server/pin-auth.ts`, `src/lib/last-user.ts`, `src/lib/validation/auth.ts`, `src/components/auth/{pin-field,form-fields}.tsx`, `src/app/auth/{sair,confirmar}/route.ts`
- Test: `tests/LoginTest.php`

**Interfaces:**
- Produces rotas: `GET /login`, `POST /login/pin` (`username`, `pin`), `POST /login/primeiro-acesso` (`username`, `pin`, `pin_confirm`), `GET /auth/sair` (`motivo` opcional → aviso), `GET /auth/confirmar` → `/login`, `GET /` → `/dashboard` ou `/login`.
- `PinAuth::account(string $username): ?array`; `PinAuth::check(array $account, string $pin, string $reason): ?string` (null = ok, senão mensagem: "Usuário ou PIN incorretos." ou a de bloqueio de `lockMessage`).
- Primeiro acesso: grava PIN só se `pin_hash IS NULL` (UPDATE condicional), audita `auth.pin_created`; login audita `auth.login` / `auth.login_failed`; saída `auth.logout`. Cookie do último usuário igual ao atual (`LAST_USER_COOKIE`).

- [ ] **Step 1: Testes que falham** — lista mestres primeiro e só ativos com `username`; PIN certo abre sessão; errado incrementa e no 5º bloqueia com a mensagem de minutos; primeiro acesso não sobrescreve PIN existente; IP acima do limite recebe a mensagem de bloqueio; `/login` com sessão → `/dashboard`.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS.
- [ ] **Step 5:** Manual no navegador: criar PIN para um usuário de teste do banco de dev, sair, entrar.
- [ ] **Step 6:** Commit `feat: login com PIN`.

### Task 9: Painel, projetos e credenciais (ler, revelar, copiar)

**Files:**
- Create: `app/Controllers/{DashboardController,ProjectController,VaultController}.php`, `app/Services/{Queries,VaultSettings}.php`, views `dashboard.php`, `project/{show,tab-*}.php`, `partials/credential-card.php`, `partials/password-policy-notice.php`
- Port: `src/app/(app)/dashboard/page.tsx`, `src/app/(app)/projetos/[slug]/*`, `src/components/dashboard/*`, `src/components/vault/*`, `src/server/{queries,vault,vault-actions}.ts`, `src/lib/{categories,format}.ts`, `src/config/policies.ts`
- Test: `tests/ProjectTest.php`, `tests/RevealTest.php`

**Interfaces:**
- Produces rotas: `GET /dashboard`, `GET /projetos/{slug}?aba=<redes|site|midia|outros|info|historico>`, `POST /cofre/revelar` (`credential_id`, `field` ∈ secret|recovery|notes, `purpose` ∈ reveal|copy) → JSON `{ok,value,hideAfterSeconds,clearClipboardAfterSeconds}` ou `{ok:false,message}`, `POST /cofre/copiar-usuario`.
- `Queries::listCredentials(array $s, string $clientId): array` (filtrado por `Authz`), `Queries::listCategories(array $s): array`, `Queries::getClientByName(array $s, string $name): ?array`.
- Revelar: checa `canViewCredential` (senão `{ok:false,"Sem permissão para esta credencial."}`), decifra, audita `credential.reveal` / `credential.copy_secret` (metadata `field`) — a auditoria acontece antes de devolver o valor; copiar usuário audita `credential.copy_username`.

- [ ] **Step 1: Testes que falham** — visualizador fora do escopo recebe 404 em `/projetos/{slug}` do cliente alheio; revelar sem permissão → mensagem; revelar com chave ausente → mensagem da Review Focus; revelar grava auditoria; campo vazio → "Nada cadastrado neste campo."; slug inexistente → 404.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: painel, projetos e cofre`.

### Task 10: Cadastro e edição de credenciais e clientes

**Files:**
- Create: `app/Controllers/{CredentialController,ClientController}.php`, views `credentials/form.php`, `clients/form.php`
- Port: `src/app/(app)/credenciais/*`, `src/app/(app)/clientes/*`, `src/server/record-actions.ts` (validações zod → PHP, mensagens iguais)
- Test: `tests/RecordsTest.php`

**Interfaces:**
- Produces rotas (só mestre): `GET /credenciais/nova?cliente=<id>&aba=<aba>`, `POST /credenciais`, `GET /credenciais/{id}/editar`, `POST /credenciais/{id}`, `POST /credenciais/{id}/excluir`, `GET /clientes/{id}/editar`, `POST /clientes/{id}`, `POST /clientes/{id}/excluir`.
- Salvar credencial: campo secreto vazio na edição = mantém o atual; preenchido = `VaultCrypto::encrypt` com o id da credencial (gerado antes do INSERT) e `key_version` = id da chave atual; audita `credential.create|update|delete`, `client.update|delete`.

- [ ] **Step 1: Testes que falham** — visualizador recebe 404 em todas as rotas; criar cifra e revelar devolve o texto; editar sem senha mantém a cifra; validações (nome do serviço 1–160, URL ≤2048, CPF/CNPJ 11/14 dígitos) com as mensagens do app atual; excluir cliente com credenciais respeita `ON DELETE RESTRICT` com mensagem amigável.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: cadastro de credenciais e clientes`.

### Task 11: Mídia kit

**Files:**
- Create: `app/MediaStore.php`, `app/Controllers/MediaController.php`, view `project/tab-midia.php`, `partials/media-kit.php`
- Port: `src/server/{media-kit,media-actions}.ts`, `src/lib/media-kit.ts`, `src/components/media/media-kit.tsx`, `supabase/migrations/20261030224913_media_kit_storage.sql` (políticas)
- Test: `tests/MediaTest.php`

**Interfaces:**
- Produces: `MediaStore::list(array $s, string $clientId): array` (por categoria de `lib/media-kit.ts`), `MediaStore::store(array $s, string $clientId, string $category, array $uploadedFile): array`, `MediaStore::delete(array $s, string $fileId): void`, `MediaStore::path(string $fileId): string`. Rotas: `GET /midia/{id}` (inline), `GET /midia/{id}/baixar`, `GET /midia/cliente/{clientId}/tudo.zip`, `POST /midia/enviar` (mestre), `POST /midia/{id}/excluir` (mestre), logo do projeto = primeiro arquivo da categoria `logos`.
- Nome em disco = `<uuid>.<ext permitida>`; nome original só em `media_files.original_name`; MIME real via `finfo`; extensões permitidas iguais às aceitas hoje; `STORAGE_DIR` com `.htaccess` `Require all denied` e sem execução.

- [ ] **Step 1: Testes que falham** — visualizador fora do escopo → 404 ao baixar; `../../x.php` e `foto.php` com MIME de imagem rejeitados; arquivo salvo com nome UUID; visualizador não envia nem exclui; ZIP contém os arquivos visíveis.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: mídia kit`.

### Task 12: Pessoas com acesso e convites

**Files:**
- Create: `app/Controllers/{MembersController,InvitationController,AcceptInvitationController}.php`, views `members/index.php`, `invitations/index.php`, `auth/accept.php`
- Port: `src/app/(app)/usuarios/*`, `src/app/(app)/convites/*`, `src/app/(auth)/convite/[token]/*`, `src/server/member-actions.ts`, `src/server/auth-actions.ts` (`acceptInvitation`), `src/lib/tokens.ts`, `src/components/shared/copy-link.tsx`, função `accept_invitation` (`pin_access.sql`)
- Test: `tests/MembersFlowTest.php`, `tests/InvitationTest.php`

**Interfaces:**
- Produces rotas: `GET /usuarios`, `POST /usuarios/{memberId}/status`, `POST /usuarios/{memberId}/redefinir` (zera `auth_pins`, `Session::bumpVersion`, audita `auth.access_reset`), `GET /convites`, `POST /convites`, `POST /convites/{id}/revogar`, `GET /convite/{token}`, `POST /convite/{token}`.
- Token: 32 bytes aleatórios base64url, guardado só como `hash('sha256')`; link `APP_URL/convite/{token}`; aceite em uma transação: trava o convite (`FOR UPDATE`), valida não aceito/revogado/expirado, cria `users` + `organization_members` + `member_scopes` (se viewer) + `auth_pins`, marca aceito; mensagens iguais às atuais.

- [ ] **Step 1: Testes que falham** — visualizador recebe 404 em `/usuarios` e `/convites`; desativar último mestre mostra a mensagem; redefinir derruba a sessão do alvo; convite aceito duas vezes → "Convite inválido ou expirado. Peça um novo convite."; convite viewer cria escopos; username já existente → "Este nome de usuário já existe. Peça um novo convite."
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: pessoas e convites`.

### Task 13: Fechamento — manifest, erros, verificação de exposição e guia de implantação

**Files:**
- Create: `app/Controllers/MetaController.php` (manifest, 404/500 com layout), `tools/check-exposure.php` (recebe uma URL base; requisita uma lista de caminhos privados — `app/Config.php`, `database/migrations/001_schema.sql`, `docs/...`, `.git/config`, `tools/...`, `config.local.php`, `../private/config.local.php` — e falha se algum devolver 200), `docs/IMPLANTACAO.md` (passo a passo com prints em linguagem simples: criar banco MySQL, implantação Git, `config.local.php`, pastas `private/storage` e `private/sessions`, importar `import.sql` no phpMyAdmin, enviar arquivos do mídia kit, testar)
- Port: `src/app/manifest.ts`, `src/app/{icon,apple-icon}.png`
- Test: `tests/MetaTest.php`

- [ ] **Step 1: Testes que falham** — manifest com nome "Segurança Web MKTCenter"; rota desconhecida → 404 com layout; exceção → 500 sem detalhes técnicos.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS (`php tests/run.php` completo).
- [ ] **Step 5:** `php tools/check-exposure.php http://127.0.0.1:8080` → nenhum 200.
- [ ] **Step 6:** Verificação ponta a ponta local com os dados migrados (todas as telas, mestre e um visualizador de teste), screenshots comparados com o app Next.
- [ ] **Step 7:** Commit `feat: fechamento e guia de implantação` e `git push`.
- [ ] **Step 8:** Implantação guiada com a MKT seguindo `docs/IMPLANTACAO.md`; depois `php tools/check-exposure.php https://seguranca.mktcenter.com.br` → nenhum 200.
