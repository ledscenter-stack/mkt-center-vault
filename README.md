# MKT CENTER VAULT

Cofre privado da **MKT Center Marketing Digital** para clientes, credenciais, projetos,
hospedagens, domínios e pagamentos.

> Estado atual: **Fase 1 concluída** — arquitetura, identidade visual, navegação e
> dashboard com estados vazios reais. Banco, login e cofre entram nas Fases 2 e 3.

## Documentação

- [Arquitetura técnica e modelo de dados](docs/ARQUITETURA.md)
- [Plano de segurança e criptografia](docs/SEGURANCA.md)

## Rodar localmente

Requisitos: Node.js 20.9 ou superior.

```bash
npm install
cp .env.example .env.local   # preencher a partir da Fase 2
npm run dev                  # http://localhost:3000
```

| Comando | O que faz |
|---|---|
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` | build de produção |
| `npm run start` | serve o build de produção |
| `npm run lint` | ESLint |

## Regras do repositório

- Nunca versionar `.env.local` nem qualquer chave (`service_role`, tokens).
- Nada de deploy, DNS ou migração de produção sem autorização da MKT Center.
