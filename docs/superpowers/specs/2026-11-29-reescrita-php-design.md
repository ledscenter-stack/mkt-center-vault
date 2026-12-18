# Segurança Web MKTCenter em PHP + MySQL (tudo na Hostinger) — design

Data: 29/11/2026 · Origem: reescrita do `mkt-center-vault` (Next.js 16 + Supabase)

## 1. Intenção

A MKT Center quer o cofre de acessos dos clientes rodando em **seguranca.mktcenter.com.br**,
**inteiramente na Hostinger** (plano "Site PHP/HTML", que inclui MySQL), sem Vercel e sem Supabase.
Motivos: o plano não roda Node.js, e o Supabase gratuito **pausou por inatividade** e derrubou o sistema
em 29/11 — a MKT quer tudo num lugar só, que não pause.

Pedido explícito: **tudo igual** — todas as telas e o mesmo visual, entregues de uma vez.

## 2. Metas, não-metas e anti-metas

**Metas**
- Paridade funcional com o app atual (seção 7) e o mesmo visual.
- PHP 8.2+ e MySQL/MariaDB da Hostinger; sem Composer, Node ou processos em segundo plano em produção.
- Migrar todos os dados do Supabase (tabelas + arquivos do mídia kit) sem perda.
- Publicar pela implantação Git da Hostinger.

**Não-metas**
- Mudar regras de negócio, permissões ou recursos.
- Manter Supabase ou Vercel em paralelo depois da virada.

**Anti-metas (fracasso mesmo "funcionando")**
- Qualquer segredo (senha do MySQL, `AUTH_PEPPER`, `VAULT_KEYS`) chegar ao navegador ou ficar baixável.
- Código, configuração, arquivos do mídia kit ou backups acessíveis por URL direta.
- Um "visualizador" enxergar cliente/credencial fora do seu escopo.
- Senha revelada ou copiada sem registro na auditoria; auditoria alterável.
- Organização ficar sem mestre, ou com mais de 3 mestres ativos.

## 3. Restrições

- Hospedagem compartilhada Hostinger: PHP 8.2+ com `pdo_mysql`, `openssl`, `sodium`, `curl`, `mbstring`, `fileinfo`.
- A implantação Git copia **a raiz do repositório** para `public_html`: tudo que não é público precisa de
  bloqueio por `.htaccess`; segredos e arquivos enviados ficam **fora** de `public_html`.
- MySQL não tem RLS: **toda autorização passa a ser do PHP**, centralizada e testada.

## 4. Abordagens consideradas

Para o código (decidido pela MKT): **PHP puro** (escolhida) · Laravel (pesado para hospedagem compartilhada)
· PHP + PDO direto no Postgres do Supabase (frágil, sem RLS).

Para os dados (decidido pela MKT após conversa): **MySQL da Hostinger** (escolhida — elimina a pausa do
Supabase e concentra tudo num painel; custo: login, permissões e arquivos passam a ser código próprio)
· manter Supabase via HTTP (menos trabalho, mas continua sujeito à pausa e a dois fornecedores).

## 5. Arquitetura

### 5.1 Estrutura (novo repositório `mkt-center-vault-php`)

```
/.htaccess          → HTTPS, cabeçalhos, nega tudo exceto /index.php e /assets; front controller
/index.php          → único ponto de entrada (roteador)
/assets/            → CSS compilado, fontes, logos, ícones SVG, JS mínimo (público)
/app/               → código PHP (bloqueado; .htaccess "Require all denied" próprio)
    bootstrap, router, config, Db (PDO), Auth, Authz (permissões), Csrf, Csp,
    PinCrypto, VaultCrypto, Audit, Storage, Controllers/, Views/
/database/          → schema.sql (MySQL) e migrações numeradas (bloqueado)
/tools/             → migrar-do-supabase.php (uso único, linha de comando local) (bloqueado)
/tests/             → testes (bloqueado)
/docs/              → documentação (bloqueado)
```

### 5.2 Segredos e pastas privadas

Arquivo `config.local.php` **fora de `public_html`** (ex.: `~/domains/seguranca.mktcenter.com.br/private/`),
criado pelo Gerenciador de Arquivos, com: `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`, `AUTH_PEPPER`,
`VAULT_KEYS`, `APP_URL`, e `STORAGE_DIR` (pasta privada dos arquivos do mídia kit, também fora de `public_html`).
Nunca versionado. Em desenvolvimento local, o mesmo arquivo um nível acima do projeto.

### 5.3 Banco de dados (MySQL/MariaDB, InnoDB, utf8mb4)

- Esquema equivalente ao do Supabase para as tabelas **usadas pelo app**: `organizations`, `users`
  (substitui `auth.users` + `profiles`), `organization_members`, `member_scopes`, `invitations`,
  `security_settings`, `audit_logs`, `clients`, `projects`, `project_credentials`, `credential_categories`,
  `credentials`, `payment_categories`, `auth_pins`, `media_files` (índice dos arquivos do mídia kit).
- Tabelas existentes **vazias e não usadas pelo app** (`hosting_accounts`, `domains`, `social_accounts`,
  `github_accounts`, `recurring_payments`, `payments`, `notifications`, `user_keys`, `recovery_keys`,
  `credential_key_envelopes`) **não são recriadas** (minha decisão: estão vazias em 29/11; o dump completo
  do Supabase fica guardado).
- IDs continuam UUID (`CHAR(36)`) para preservar os dados migrados e os caminhos dos arquivos.
- Regras que hoje estão no banco viram código PHP **e** restrições do MySQL onde possível:
  - limite de 3 mestres ativos e "nunca zero mestres": checado em transação com `SELECT … FOR UPDATE`
    na organização (equivalente ao trigger `enforce_master_rules`);
  - auditoria somente-inserção: triggers MySQL `BEFORE UPDATE/DELETE` em `audit_logs` que geram erro
    (se a Hostinger não permitir triggers, o usuário do banco do app recebe apenas `INSERT/SELECT` nessa
    tabela — decisão do construtor após testar);
  - `updated_at` com `ON UPDATE CURRENT_TIMESTAMP`; formatos e tamanhos com `CHECK`.

### 5.4 Login e sessão (substitui o Supabase Auth)

- Fluxo de tela idêntico: toca no nome → PIN de 6 dígitos; primeiro acesso cria PIN; convite cria conta + PIN.
- PIN: `HMAC-SHA256(AUTH_PEPPER, "pin:<PIN>")` → Argon2id (`sodium_crypto_pwhash_str`). Código de ativação igual,
  com propósito `activation`. Bloqueio progressivo idêntico (5 erros → 15 min, dobra até 24 h), contador
  compartilhado entre login e cofre. Limite adicional por IP.
- Sessão: sessão PHP no servidor (cookie `HttpOnly`, `Secure`, `SameSite=Lax`, nome próprio,
  `session_regenerate_id` no login), pasta de sessões fora de `public_html` quando possível.
- "Revogar sessões" (redefinir acesso, desativar membro): coluna `users.session_version`; cada sessão guarda a
  versão e cai se divergir.
- A cada requisição: usuário e filiação precisam estar ativos (equivalente a `requireSession`); `requireMaster` igual.
- A senha interna do Supabase Auth deixa de existir.

### 5.5 Autorização (substitui o RLS)

Uma única classe `Authz`, chamada por todos os controllers, reproduz as funções atuais:
`is_member`, `is_master`, `has_client_scope`, `can_view_client`, `can_view_project`, `can_view_credential`
(mestre vê tudo da organização; visualizador vê clientes do seu escopo, projetos do seu escopo e credenciais
ligadas a eles). **Toda consulta de listagem filtra por essas regras no SQL**; toda ação de escrita exige mestre,
como nas políticas atuais. Cada política do arquivo `row_level_security.sql` vira um teste.

### 5.6 Criptografia do cofre

AES-256-GCM via `openssl_encrypt`, nonce 96 bits, AAD `mcv:v1|<org>|<credencial>|<campo>`, formato
`v1.<keyId>.<nonce>.<cipher+tag>` (base64url) — compatível com o atual. Chave atual: id `2`.

### 5.7 Arquivos do mídia kit (substitui o Supabase Storage)

Arquivos em `STORAGE_DIR/<clientId>/<categoria>/<arquivo>`, fora de `public_html`, entregues **só por PHP**
depois de checar `can_view_client` (exibir e baixar). Envio e exclusão: só mestres. Valida tipo real
(`fileinfo`) e tamanho (limite do `upload_max_filesize` da Hostinger). "Baixar tudo" gera ZIP (`ZipArchive`;
se indisponível, baixa arquivo a arquivo — decisão do construtor).

### 5.8 Segurança da página

Mesmos cabeçalhos do app atual (HSTS, nosniff, DENY, no-referrer, noindex, COOP, Permissions-Policy);
CSP com nonce por requisição; CSRF em todo POST + checagem de `Origin`; escape obrigatório na saída;
consultas sempre preparadas (PDO).

### 5.9 Front-end

CSS do Tailwind já compilado do app atual vira `assets/app.css`; regenerado localmente com o Tailwind CLI quando
uma tela precisar de classe nova (resultado versionado). JS mínimo sem framework: revelar/copiar com ocultação
e limpeza da área de transferência, campo de PIN, menus/diálogos, tema e acessibilidade, envio de arquivos.
Ícones lucide como SVG. Projetos (`radio`, `roberto`, `pousada`) e navegação como configuração PHP,
copiados de `config/featured.ts` e `config/navigation.ts`.

## 6. Migração dos dados (uma vez)

Situação em 29/11: 1 organização, 3 usuários (Aurélio, Edigar, Roberto — mestres, PINs zerados), 3 clientes,
35 categorias de credencial, 8 credenciais (campos cifrados apagados na troca de chave; nomes, logins e
endereços preservados), 14 categorias de pagamento, 82 registros de auditoria, 1 configuração de segurança, arquivos no bucket `midia-kit`.

1. `tools/migrar-do-supabase.php` (rodado localmente) lê tudo pela API do Supabase com a secret key e gera:
   `dump-supabase-<data>.json` (cópia completa, guardada fora do repositório) e `import.sql` para o MySQL.
2. Baixa os arquivos do bucket `midia-kit` mantendo os caminhos.
3. Importa `schema.sql` + `import.sql` no MySQL da Hostinger (phpMyAdmin) e sobe os arquivos para `STORAGE_DIR`.
4. Confere contagens tabela a tabela e abre amostras pela interface.
5. Depois de validado em produção, o Supabase pode ser pausado/excluído pela MKT (não faz parte deste trabalho).

## 7. Telas e funções (paridade)

| Rota | O que faz (mantém) |
|---|---|
| `/login` | Lista usuários ativos (mestres primeiro), lembra o último; PIN; primeiro acesso cria PIN; WhatsApp "Esqueceu o PIN?" |
| `/convite/{token}` | Aceite de convite: cria usuário + PIN, aplica papel e escopos do convite, entra |
| `/auth/sair` | Encerra sessão (motivo opcional) |
| `/auth/confirmar` | Sem uso real (contas sem e-mail): redireciona para `/login` (minha decisão) |
| `/dashboard` | Painel com projetos em destaque e resumo |
| `/projetos/{slug}` | Abas redes/site/mídia/outros/info/histórico; identidade visual do projeto; credenciais por aba |
| `/credenciais/nova`, `/credenciais/{id}/editar` | Cadastro/edição com cifragem; exclusão |
| Revelar/copiar | Senha, recuperação, observações; oculta após `reveal_seconds`; limpa área de transferência; auditoria (revelar, copiar senha, copiar usuário) |
| `/clientes/{id}/editar` | Edição/exclusão de cliente |
| Mídia kit | Lista por categoria, ver, baixar, baixar tudo; mestres enviam/apagam; logo do projeto |
| `/usuarios` (mestre) | Pessoas com acesso; ativar/desativar; redefinir PIN (respeita regras de mestres) |
| `/convites` (mestre) | Criar convite (link `APP_URL/convite/{token}`, token só como hash SHA-256), listar, revogar |
| Manifest/ícones | `manifest.webmanifest`, ícones, tema |

## 8. Testes e verificação

- Testes PHP próprios (`tests/run.php`): VaultCrypto (inclui decifrar texto gerado pelo código Node atual),
  PinCrypto, bloqueio, CSRF, roteador, **cada regra de permissão** (mestre × visualizador com escopo de cliente,
  de projeto e sem escopo), limite de mestres, auditoria imutável.
- Ponta a ponta local (`php -S` + MySQL/MariaDB local ou o da Hostinger) com os dados migrados.
- Na Hostinger: nenhum arquivo fora de `/assets` e `/index.php` responde 200; arquivos do mídia kit só com sessão.

## 9. Publicação

1. MKT cria o repositório `ledscenter-stack/mkt-center-vault-php` (privado); eu envio o código.
2. Hostinger: remover a implantação Git antiga e limpar `public_html`; criar banco MySQL; criar a implantação do novo repositório.
3. Criar `config.local.php` e a pasta de arquivos fora de `public_html`; importar banco e arquivos.
4. Testar no domínio; cada pessoa cria o PIN.

## 10. Decisões deixadas ao construtor (minha decisão)

Organização interna do código; geração do CSS; ícones SVG; triggers × permissões do usuário MySQL para a
auditoria; ZIP × download individual; limites de envio conforme a Hostinger.
