# MKT CENTER VAULT — Arquitetura técnica

Sistema privado da MKT Center Marketing Digital para guardar credenciais de clientes,
projetos, hospedagens, domínios e pagamentos recorrentes.

## 1. Visão geral

```
Navegador (Next.js client)                     Servidor (Next.js na Vercel)            Supabase
┌───────────────────────────────┐              ┌──────────────────────────┐            ┌──────────────────────┐
│ UI (React + shadcn/ui)        │  HTTPS       │ Server Components        │  JWT do    │ Postgres + RLS       │
│ Cofre em memória:             │ ───────────► │ Server Actions (Zod)     │  usuário   │  dados + ciphertext  │
│  • Argon2id (senha do cofre)  │              │ Proxy: CSP + sessão      │ ─────────► │ Auth (login/e-mail)  │
│  • AES-256-GCM (Web Crypto)   │              │ Rate limiting            │            │ Funções SQL de       │
│  • ECDH P-256 (envelopes)     │              │ service_role SÓ aqui,    │            │  autorização         │
│ Segredos nunca saem em claro  │              │  e só p/ convites        │            └──────────────────────┘
└───────────────────────────────┘              └──────────────────────────┘
```

Princípio: **o servidor e o banco só veem texto cifrado**. Quem decifra é o navegador
do usuário autorizado, depois de desbloquear o cofre com a senha do cofre.

## 2. Tecnologias

| Camada | Escolha | Observação |
|---|---|---|
| Framework | Next.js 16.4 (App Router), React 19.3, TypeScript | `src/proxy.ts` substitui o antigo middleware |
| UI | Tailwind CSS 4, shadcn/ui (Radix), Lucide, Recharts 3 | tema claro/escuro com `next-themes` |
| Formulários | React Hook Form + Zod | mesmo schema Zod validado de novo no servidor |
| Banco/Auth | Supabase (Postgres, Auth, RLS) via `@supabase/ssr` | Fase 2 |
| Cripto simétrica | Web Crypto `AES-GCM` 256 bits | nativo do navegador |
| Envelopes | Web Crypto `ECDH` P-256 + `HKDF-SHA-256` | suporte universal (Chrome, Safari/iOS, Firefox) |
| Derivação de chave | Argon2id via `hash-wasm` | WebAssembly, licença MIT; Fase 3 |
| Testes | Vitest (unidade/cripto), pgTAP ou SQL de teste (RLS), Playwright (E2E) | Fase 8 |

Decisão registrada: `cacheComponents` do Next 16 fica **desligado**. A CSP com nonce
exige renderização dinâmica, e todas as telas dependem da sessão do usuário.

## 3. Estrutura de diretórios

```
mkt-center-vault/
├─ docs/                      Arquitetura, segurança, guias (Fase 10)
├─ supabase/
│  ├─ migrations/             SQL versionado (Fase 2+)
│  └─ tests/                  testes de RLS (Fase 8)
├─ src/
│  ├─ proxy.ts                CSP com nonce; renovação de sessão (Fase 2)
│  ├─ app/
│  │  ├─ (auth)/              login, recuperação, primeiro acesso, aceitar convite (Fase 2)
│  │  ├─ (vault)/desbloquear  desbloqueio do cofre (Fase 3)
│  │  └─ (app)/               área logada: dashboard, clientes, credenciais, …
│  ├─ components/
│  │  ├─ ui/                  componentes shadcn (gerados)
│  │  ├─ layout/              sidebar, topbar, busca, tema
│  │  ├─ dashboard/           cards, gráficos, alertas
│  │  └─ brand/               logotipo
│  ├─ config/navigation.ts    menu + papéis + fase de cada módulo
│  ├─ lib/
│  │  ├─ supabase/            clientes browser/servidor (Fase 2)
│  │  ├─ crypto/              envelope, KDF, formato versionado (Fase 3)
│  │  ├─ vault/               estado do cofre em memória, auto-bloqueio (Fase 3)
│  │  ├─ validation/          schemas Zod compartilhados
│  │  └─ dashboard/           consultas agregadas
│  └─ server/                 server actions e regras de autorização
└─ tests/                     unidade + E2E
```

## 4. Papéis e autorização

| Papel | Quem | Pode |
|---|---|---|
| `master` | no máximo **3** por organização | tudo: CRUD, usuários, convites, permissões, auditoria |
| `viewer` | convidados | só leitura dos clientes/projetos concedidos; revelar senhas desses escopos |

Três camadas, nessa ordem de confiança:

1. **RLS no Postgres** (fonte da verdade). Toda tabela com dados tem RLS e políticas
   baseadas em funções `private.is_master(org)` e `private.can_view_client(client)`.
2. **Server Actions** revalidam papel e escopo com Zod antes de gravar.
3. **Interface** apenas esconde o que o usuário não pode usar.

**Limite de 3 mestres**: aplicado no banco com trigger `BEFORE INSERT OR UPDATE` em
`organization_members` que trava a organização (`SELECT … FOR UPDATE`) e recusa o 4º
`master` ativo. Assim nem a interface, nem uma chamada direta à API, nem duas
requisições simultâneas conseguem furar o limite.

**Primeiro administrador**: não existe usuário/senha padrão. Na primeira execução,
a rota `/primeiro-acesso` só funciona se não houver nenhuma organização e se for
informado um token de instalação de uso único (variável `VAULT_SETUP_TOKEN`, só no
servidor). Os outros dois mestres entram por convite.

**Papéis nunca vêm de `user_metadata`** (editável pelo próprio usuário): ficam em
`organization_members`, consultados pelas políticas RLS.

## 5. Modelo de dados (resumo)

Todas as tabelas: `id uuid default gen_random_uuid()`, `created_at`, `updated_at`,
`organization_id` (isolamento entre organizações) e RLS ligado.

| Tabela | Conteúdo principal |
|---|---|
| `organizations` | a MKT Center (multiorganização pronta, se um dia precisar) |
| `profiles` | nome, e-mail, status ativo/inativo (1–1 com `auth.users`) |
| `organization_members` | `user_id`, `role` (`master`/`viewer`), `status` |
| `invitations` | e-mail, papel, escopos, hash do token, expiração, quem convidou |
| `member_scopes` | concessões do viewer: `client_id` ou `project_id` |
| `user_keys` | chave pública ECDH; chave privada **cifrada** pela senha do cofre; parâmetros Argon2id; salt |
| `recovery_keys` | chave privada cifrada pela chave de recuperação (nunca a chave em si) |
| `clients` | cadastro do cliente (CNPJ/CPF, contato, status) |
| `projects` | projeto, tipo, links, status |
| `credentials` | metadados em claro (serviço, categoria, URL, usuário) + campos secretos **cifrados** |
| `credential_categories` | categorias padrão + personalizadas |
| `project_credentials` | N–N projeto ↔ credencial (sem duplicar) |
| `credential_key_envelopes` | a chave da credencial embrulhada para cada usuário autorizado |
| `hosting_accounts`, `domains`, `social_accounts`, `github_accounts` | dados específicos; senha via `credential_id` |
| `payment_categories`, `payments`, `recurring_payments` | financeiro, valores em centavos |
| `audit_logs` | append-only; sem conteúdo de senha |
| `notifications`, `security_settings` | alertas e preferências (tempo de bloqueio, tempo de revelação) |

Decisão de modelagem: hospedagens, domínios, redes e GitHub **apontam** para uma
`credential`. Assim existe um só lugar com segredo cifrado e um só fluxo de envelope.

O que fica em claro (para buscar e filtrar): nome do serviço, categoria, URL, nome de
usuário, e-mail de acesso. O que é cifrado: senha, códigos de recuperação, tokens,
observações sensíveis. Se a MKT Center preferir cifrar também usuário/e-mail, a busca
por esses campos deixa de funcionar no servidor — decisão a confirmar na Fase 4.

## 6. Roadmap

| Fase | Entrega |
|---|---|
| 1 ✅ | Arquitetura, estrutura, identidade visual, shell e dashboard (estados vazios reais) |
| 2 | Supabase, migrations, Auth, 3 mestres, convites, viewers, RLS |
| 3 | Cofre: chaves por usuário, Argon2id, envelopes, desbloqueio, auto-bloqueio, recuperação |
| 4 | Clientes e credenciais (revelar/copiar com auditoria) |
| 5 | Projetos, hospedagens, domínios, redes, GitHub |
| 6 | Financeiro e recorrências |
| 7 | Dashboard com dados reais, busca global, relatórios |
| 8 | Auditoria completa, rate limiting, testes (incl. negativos) |
| 9 | Responsividade fina, desempenho |
| 10 | Documentação, backup, guias, publicação |

Ver também: [SEGURANCA.md](SEGURANCA.md).
