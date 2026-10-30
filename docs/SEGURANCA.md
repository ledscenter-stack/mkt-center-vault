# MKT CENTER VAULT — Plano de segurança e criptografia

Este documento define o modelo antes da implementação (Fase 3). Nenhum algoritmo é
inventado: só primitivas padronizadas, disponíveis na Web Crypto API, mais Argon2id
(RFC 9106) via `hash-wasm`.

## 0. Acesso por usuário + PIN (decisão da MKT Center, 30/10/2026)

O login não usa e-mail e senha. Cada pessoa toca no próprio nome e digita um **PIN de
6 números**. Usuários padrão: os 3 administradores mestres **Edigar, Roberto e Aurélio**
(script `scripts/provisionar-mestres.mts`).

- **Primeiro acesso (decisão da MKT, 30/10/2026):** a pessoa toca no próprio nome, cria o
  PIN e já entra — **sem código de ativação**. Risco aceito: enquanto alguém não criou o PIN,
  quem abrir o app primeiro pode criá-lo no lugar dessa pessoa. Por isso cada mestre deve
  criar o PIN assim que receber o acesso. A gravação é condicional (só se ainda não houver
  PIN), então um PIN existente nunca é sobrescrito por esta tela.
- **Guarda do PIN:** `scrypt` (N=2¹⁵, r=8) com salt individual e **pepper** (`AUTH_PEPPER`,
  só no servidor). Com uma cópia apenas do banco não dá para testar as 1 milhão de
  combinações offline. Tabela `auth_pins` acessível só pelo servidor.
- **Bloqueio:** 5 PINs errados seguidos bloqueiam por 15 min; cada novo bloqueio dobra o
  tempo, até 24 h. Tudo registrado na auditoria.
- **Sessão:** depois de conferir o PIN, o servidor abre a sessão do Supabase Auth com uma
  senha interna derivada do pepper. O PIN nunca é enviado ao Supabase.
- **Esqueci o PIN:** não há recuperação por e-mail. A tela de login mostra o contato do
  suporte no WhatsApp ((11) 97890-9876, em `src/config/policies.ts`). Um mestre usa
  **Usuários → Redefinir PIN**, que apaga o PIN e encerra as sessões; a pessoa cria um novo
  no próximo acesso.
- **Mídia kit:** arquivos no bucket privado `midia-kit` do Supabase Storage
  (`<cliente>/<categoria>/<arquivo>`, até 50 MB). Ver: quem pode ver o cliente; enviar e
  apagar: mestres. Acesso só por links temporários de 1 h. Plano grátis: 1 GB no total.
- **Impacto no cofre (Fase 3):** um PIN de 6 dígitos é fraco demais para derivar a chave do
  cofre no navegador (1 milhão de combinações). Por isso o modelo de "conhecimento zero"
  descrito nas seções 2–6 abaixo **foi substituído** pelo modelo da seção 0.1. As tabelas
  `user_keys`, `recovery_keys` e `credential_key_envelopes` ficam sem uso por enquanto.

## 0.1 Cofre implementado (Fase 3)

- **Cifra no servidor:** senha, código de recuperação e observações de cada credencial são
  cifrados com **AES-256-GCM** (OpenSSL via `node:crypto`), nonce aleatório de 96 bits,
  antes de gravar no banco (`src/lib/vault-crypto.ts`).
- **Chave fora do banco:** `VAULT_KEYS` existe só nas variáveis secretas da Vercel e no
  `.env.local`. Quem copiar o banco (backup vazado, acesso indevido ao Supabase) **não lê
  nenhuma senha**.
- **Formato versionado** `v1.<id da chave>.<nonce>.<cifra>` e **AAD** com organização +
  credencial + campo: cifra copiada para outro registro ou adulterada é recusada.
- **Rotação:** acrescentar `,2:<nova chave>` em `VAULT_KEYS`; a maior cifra, as antigas
  continuam decifrando até a recifragem.
- **Desbloqueio:** revelar/copiar exige o PIN de novo. O desbloqueio é um cookie `httpOnly`
  assinado, preso ao usuário **e** à sessão de login, e expira após o tempo de
  inatividade configurado (padrão 10 min). O mesmo contador de tentativas do login vale aqui.
- **Autorização em camadas:** RLS (o visualizador só lê credenciais dos clientes/projetos
  liberados) + checagem no servidor + `log_vault_event` (recusa se não houver acesso).
- **Auditoria:** desbloqueio, bloqueio, revelação, cópia de senha e de usuário.
- **Limite honesto:** o servidor do app consegue decifrar (é ele quem guarda a chave).
  Quem controlar a conta da Vercel tem acesso às senhas. Proteja essa conta com 2FA.

### ⚠️ Cópia de segurança da chave do cofre

Sem `VAULT_KEYS` **todas as senhas cadastradas ficam irrecuperáveis**. Guarde uma cópia
offline do valor (impresso em envelope lacrado ou num gerenciador de senhas pessoal) e
nunca o coloque no GitHub ou em conversas.

## 1. Três segredos diferentes

| Segredo | Para que serve | Onde vive | Quem conhece |
|---|---|---|---|
| **Senha de login** | autenticar no Supabase Auth | hash bcrypt no Supabase | só o usuário |
| **Senha do cofre** | derivar a chave que abre a chave privada do usuário | **em lugar nenhum** | só o usuário |
| **Chaves criptográficas** | cifrar credenciais | cifradas no banco; abertas só na memória do navegador | — |

Trocar ou recuperar a senha de login **não** dá acesso ao cofre. Um administrador
pode redefinir o login de alguém, mas não consegue ler nem redefinir o cofre dessa pessoa.

## 2. Hierarquia de chaves (criptografia de envelope)

```
senha do cofre ──Argon2id(salt individual)──► KEK (AES-256)
                                               │ AES-GCM wrap
                                               ▼
                         chave privada ECDH P-256 do usuário  ◄── também embrulhada pela
                                               │                    CHAVE DE RECUPERAÇÃO
                         ECDH + HKDF-SHA-256   │
                                               ▼
                 envelope por usuário ──► DEK da credencial (AES-256, aleatória)
                                               │ AES-256-GCM, nonce de 96 bits aleatório
                                               ▼
                                    senha / token / código de recuperação
```

- **DEK** (data encryption key): uma chave aleatória por credencial, gerada com
  `crypto.getRandomValues`/`generateKey`. Nunca é reaproveitada entre credenciais.
- **Envelope**: para cada usuário autorizado, a DEK é embrulhada com a chave pública
  dele (ECDH efêmero + HKDF-SHA-256 → chave AES-GCM). Fica em `credential_key_envelopes`.
- **Dar acesso** a um viewer = o navegador de um mestre abre a DEK e cria um envelope
  novo para a chave pública do viewer. **Revogar** = apagar o envelope e, para
  garantia total, **rotacionar** a DEK (recifrar o segredo e recriar os envelopes
  restantes), porque o viewer pode ter guardado o valor antes.
- Por isso a permissão por cliente/projeto é **criptográfica**, não só de RLS: quem
  não tem envelope não consegue decifrar mesmo que leia o texto cifrado.

## 3. Formato versionado e proteção contra adulteração

Cada campo cifrado é guardado como:

```
v1 . key_version . nonce(12 bytes, base64url) . ciphertext+tag(base64url)
```

AES-GCM recebe **AAD** (dados associados autenticados) com:
`"mcv:v1" | organization_id | credential_id | nome_do_campo | key_version`.

Efeito: copiar o texto cifrado de uma credencial para outra, trocar campos entre si
ou misturar versões de chave faz a decifração **falhar** (a tag não confere).

Limitação declarada: um servidor comprometido poderia devolver uma versão **antiga
e válida** do mesmo campo (rollback). Mitigação: `key_version`/`updated_at` também
autenticados e exibidos; alteração de credenciais gera auditoria. Não prometemos mais
que isso.

## 4. Argon2id

- Parâmetros iniciais: memória 64 MiB, 3 iterações, paralelismo 1, saída 32 bytes,
  salt aleatório de 16 bytes **por usuário**. Valores guardados junto da chave
  cifrada para permitir endurecer depois sem quebrar contas antigas.
- Será medido em celular de entrada na Fase 3; se ficar lento demais, ajusta-se a
  memória dentro das recomendações da RFC 9106 / OWASP — nunca abaixo de 19 MiB.

## 5. Recuperação

Na criação do cofre o usuário recebe uma **chave de recuperação** (256 bits aleatórios,
mostrados uma única vez, em grupos legíveis). Ela embrulha uma segunda cópia da chave
privada (`recovery_keys`).

- Esqueceu a senha do cofre, mas tem a chave de recuperação → abre a chave privada e
  define nova senha do cofre.
- Perdeu **as duas** → **não há recuperação matemática** daquele cofre pessoal.
  Um mestre pode emitir novos envelopes para essa pessoa (re-compartilhar) depois que
  ela criar um cofre novo — ou seja, o acesso é restaurado por outro mestre, não
  pela empresa nem pelo servidor.
- Consequência importante: se os **três mestres** perderem senha e chave de
  recuperação ao mesmo tempo, os dados cifrados ficam irrecuperáveis. Recomendação:
  imprimir as chaves de recuperação e guardá-las em cofre físico separado.

## 6. Cofre em uso

- Chaves só na memória (objetos `CryptoKey` não extraíveis quando possível).
  **Nada** de chave ou senha em `localStorage`, `sessionStorage`, IndexedDB ou cookies.
- **Bloqueio automático** após inatividade configurável (padrão 10 min), ao ocultar a
  aba por longo período e ao sair; o bloqueio descarta as chaves da memória.
- Senha revelada some depois de tempo configurável (padrão 20 s).
- Cópia para a área de transferência: o app tenta limpar após 30 s **se o conteúdo
  ainda for o copiado**. Isso não é garantia — gerenciadores de clipboard do sistema
  podem guardar cópias.
- Revelar e copiar geram registro em `audit_logs` (só o evento, nunca o valor).

## 7. Aplicação web

- **CSP** com nonce por requisição e `strict-dynamic` (`src/proxy.ts`); `frame-ancestors 'none'`.
- Cabeçalhos: HSTS, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`,
  `Permissions-Policy` restritiva, `noindex`.
- **service_role** do Supabase: só em variável de servidor sem prefixo `NEXT_PUBLIC_`,
  importada apenas por módulos `server-only`, usada só para enviar convites.
- Server Actions: validação Zod, checagem de origem do Next (CSRF), rate limiting por
  usuário/IP nas rotas de login, desbloqueio, convite e revelação.
- Logs e relatórios de erro com filtro de campos sensíveis; sem analytics de terceiros.
- Dependências com versão exata e `package-lock.json` versionado.

## 8. Ameaças fora do alcance

Nenhum app web consegue proteger contra: computador do usuário com malware/keylogger,
extensões maliciosas no navegador do usuário, ou alguém que já viu a senha na tela.
Essas situações são tratadas por processo (2FA, dispositivos confiáveis, rotação de
senhas dos clientes), não por código.

## 9. Pontos que precisam da sua decisão

1. Cifrar também **usuário/e-mail** das credenciais? Mais sigilo, mas sem busca por esses campos.
2. Tornar **2FA (TOTP)** do Supabase obrigatório para os mestres? (Recomendado.)
3. Tempo padrão de bloqueio automático e de exibição da senha.
