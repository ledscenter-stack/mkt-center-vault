import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { as, createAuthUser, createTestDb } from "./harness";

const CIPHER = "v1.1.bm9uY2U.Y2lwaGVydGV4dA"; // formato válido, conteúdo irrelevante

let db: PGlite;
let org: string;
let master1: string, master2: string, master3: string, extra: string;
let viewerClient: string, viewerProject: string;
let clientA: string, clientB: string, projectA: string;
let credA: string, credA2: string, credB: string;

async function addMember(userId: string, role: "master" | "viewer", orgId = org) {
  const { rows } = await db.query<{ id: string }>(
    `insert into public.organization_members (organization_id, user_id, role)
     values ($1, $2, $3) returning id`,
    [orgId, userId, role]
  );
  await db.query(
    `insert into public.profiles (id, full_name, email)
     select id, 'Usuário', email from auth.users where id = $1 on conflict do nothing`,
    [userId]
  );
  return rows[0].id;
}

async function count(tx: { query: PGlite["query"] }, table: string) {
  const { rows } = await tx.query<{ n: number }>(`select count(*)::int as n from public.${table}`);
  return rows[0].n;
}

beforeAll(async () => {
  db = await createTestDb();

  master1 = await createAuthUser(db, "m1@mkt.com");
  const { rows } = await as(db, "service_role", null, (tx) =>
    tx.query<{ id: string }>(
      `select public.bootstrap_organization('MKT Center', $1, 'Mestre 1', 'm1@mkt.com') as id`,
      [master1]
    )
  );
  org = rows[0].id;

  master2 = await createAuthUser(db, "m2@mkt.com");
  master3 = await createAuthUser(db, "m3@mkt.com");
  extra = await createAuthUser(db, "m4@mkt.com");
  viewerClient = await createAuthUser(db, "v1@cliente.com");
  viewerProject = await createAuthUser(db, "v2@cliente.com");
  await addMember(master2, "master");
  await addMember(master3, "master");

  // Mestre cadastra dados pela própria sessão (sob RLS)
  await as(db, "authenticated", master1, async (tx) => {
    const cat = (
      await tx.query<{ id: string }>(
        `select id from public.credential_categories where name = 'WordPress'`
      )
    ).rows[0].id;
    clientA = (
      await tx.query<{ id: string }>(
        `insert into public.clients (organization_id, name) values ($1, 'Cliente A') returning id`,
        [org]
      )
    ).rows[0].id;
    clientB = (
      await tx.query<{ id: string }>(
        `insert into public.clients (organization_id, name) values ($1, 'Cliente B') returning id`,
        [org]
      )
    ).rows[0].id;
    projectA = (
      await tx.query<{ id: string }>(
        `insert into public.projects (organization_id, client_id, name) values ($1, $2, 'Site A') returning id`,
        [org, clientA]
      )
    ).rows[0].id;
    const insertCred = async (client: string, name: string) =>
      (
        await tx.query<{ id: string }>(
          `insert into public.credentials (organization_id, client_id, category_id, service_name, secret_ciphertext)
           values ($1, $2, $3, $4, $5) returning id`,
          [org, client, cat, name, CIPHER]
        )
      ).rows[0].id;
    credA = await insertCred(clientA, "WP do site A");
    credA2 = await insertCred(clientA, "FTP do cliente A");
    credB = await insertCred(clientB, "WP do cliente B");
    await tx.query(
      `insert into public.project_credentials (organization_id, project_id, credential_id) values ($1, $2, $3)`,
      [org, projectA, credA]
    );
  });

  const mClient = await addMember(viewerClient, "viewer");
  const mProject = await addMember(viewerProject, "viewer");
  await db.query(
    `insert into public.member_scopes (organization_id, member_id, client_id) values ($1, $2, $3)`,
    [org, mClient, clientA]
  );
  await db.query(
    `insert into public.member_scopes (organization_id, member_id, project_id) values ($1, $2, $3)`,
    [org, mProject, projectA]
  );
});

describe("instalação e limite de mestres", () => {
  it("bootstrap cria categorias padrão e recusa segunda instalação", async () => {
    const { rows } = await db.query<{ n: number }>(
      `select count(*)::int as n from public.credential_categories where organization_id = $1`,
      [org]
    );
    expect(rows[0].n).toBeGreaterThan(30);
    await expect(
      as(db, "service_role", null, (tx) =>
        tx.query(`select public.bootstrap_organization('Outra', $1, 'X', 'x@x.com')`, [extra])
      )
    ).rejects.toThrow(/já instalado/);
  });

  it("bloqueia o 4º mestre, até pelo service_role", async () => {
    await expect(addMember(extra, "master")).rejects.toThrow(/Limite de 3/);
  });

  it("bloqueia promover visualizador a 4º mestre", async () => {
    await expect(
      as(db, "authenticated", master1, (tx) =>
        tx.query(
          `update public.organization_members set role = 'master' where user_id = $1`,
          [viewerClient]
        )
      )
    ).rejects.toThrow(/Limite de 3/);
  });

  it("usuário comum e anônimo não podem chamar as RPCs administrativas", async () => {
    await expect(
      as(db, "authenticated", master1, (tx) =>
        tx.query(`select public.bootstrap_organization('X', $1, 'X', 'x@x.com')`, [extra])
      )
    ).rejects.toThrow(/permission denied/);
    await expect(
      as(db, "anon", null, (tx) =>
        tx.query(`select public.accept_invitation(repeat('a', 64), $1, 'X', 'x')`, [extra])
      )
    ).rejects.toThrow(/permission denied/);
  });
});

describe("mestre", () => {
  it("vê todos os clientes e credenciais da organização", async () => {
    await as(db, "authenticated", master2, async (tx) => {
      expect(await count(tx, "clients")).toBe(2);
      expect(await count(tx, "credentials")).toBe(3);
    });
  });
});

describe("visualizador com escopo de cliente", () => {
  it("vê só o cliente A e as credenciais dele", async () => {
    await as(db, "authenticated", viewerClient, async (tx) => {
      expect(await count(tx, "clients")).toBe(1);
      const { rows } = await tx.query<{ id: string }>(`select id from public.credentials order by service_name`);
      expect(rows.map((r) => r.id).sort()).toEqual([credA, credA2].sort());
    });
  });

  it("não cria, não edita e não exclui", async () => {
    await expect(
      as(db, "authenticated", viewerClient, (tx) =>
        tx.query(`insert into public.clients (organization_id, name) values ($1, 'Invasor')`, [org])
      )
    ).rejects.toThrow(/row-level security/);

    const updated = await as(db, "authenticated", viewerClient, (tx) =>
      tx.query(`update public.clients set name = 'Alterado' where id = $1`, [clientA])
    );
    expect(updated.affectedRows).toBe(0);

    const deleted = await as(db, "authenticated", viewerClient, (tx) =>
      tx.query(`delete from public.credentials where id = $1`, [credA])
    );
    expect(deleted.affectedRows).toBe(0);
  });

  it("não lê usuários, convites nem auditoria", async () => {
    await as(db, "authenticated", viewerClient, async (tx) => {
      expect(await count(tx, "invitations")).toBe(0);
      expect(await count(tx, "audit_logs")).toBe(0);
      expect(await count(tx, "organization_members")).toBe(1); // só a própria filiação
    });
  });
});

describe("visualizador com escopo de projeto", () => {
  it("vê o projeto, o nome do cliente e só a credencial vinculada", async () => {
    await as(db, "authenticated", viewerProject, async (tx) => {
      expect(await count(tx, "projects")).toBe(1);
      expect(await count(tx, "clients")).toBe(1);
      const { rows } = await tx.query<{ id: string }>(`select id from public.credentials`);
      expect(rows.map((r) => r.id)).toEqual([credA]);
    });
  });

  it("não vê ativos do cliente inteiro (hospedagem)", async () => {
    await as(db, "authenticated", master1, (tx) =>
      tx.query(
        `insert into public.hosting_accounts (organization_id, client_id, provider) values ($1, $2, 'Hostinger')`,
        [org, clientA]
      )
    );
    await as(db, "authenticated", viewerProject, async (tx) => {
      expect(await count(tx, "hosting_accounts")).toBe(0);
    });
    await as(db, "authenticated", viewerClient, async (tx) => {
      expect(await count(tx, "hosting_accounts")).toBe(1);
    });
  });
});

describe("isolamento entre organizações", () => {
  let org2: string;
  let outsider: string;

  beforeAll(async () => {
    outsider = await createAuthUser(db, "dono@outra.com");
    org2 = (
      await db.query<{ id: string }>(
        `insert into public.organizations (name) values ('Outra agência') returning id`
      )
    ).rows[0].id;
    await addMember(outsider, "master", org2);
  });

  it("mestre de outra organização não vê nada da MKT Center", async () => {
    await as(db, "authenticated", outsider, async (tx) => {
      expect(await count(tx, "clients")).toBe(0);
      expect(await count(tx, "credentials")).toBe(0);
      expect(await count(tx, "audit_logs")).toBe(0);
    });
  });

  it("não consegue gravar na organização alheia", async () => {
    await expect(
      as(db, "authenticated", outsider, (tx) =>
        tx.query(`insert into public.clients (organization_id, name) values ($1, 'X')`, [org])
      )
    ).rejects.toThrow(/row-level security/);
  });

  it("não consegue ligar projeto próprio a cliente alheio", async () => {
    await expect(
      as(db, "authenticated", outsider, (tx) =>
        tx.query(
          `insert into public.projects (organization_id, client_id, name) values ($1, $2, 'X')`,
          [org2, clientA]
        )
      )
    ).rejects.toThrow(/foreign key/);
  });
});

describe("anônimo", () => {
  it("não tem acesso a nenhuma tabela", async () => {
    for (const table of ["clients", "credentials", "profiles", "audit_logs", "user_keys"]) {
      await expect(
        as(db, "anon", null, (tx) => tx.query(`select 1 from public.${table} limit 1`))
      ).rejects.toThrow(/permission denied/);
    }
  });
});

describe("auditoria", () => {
  it("registra revelação de senha com o ator correto", async () => {
    await as(db, "authenticated", viewerClient, (tx) =>
      tx.query(`select public.log_vault_event('credential.reveal', $1)`, [credA])
    );
    const { rows } = await db.query<{ actor_id: string; action: string }>(
      `select actor_id, action from public.audit_logs order by id desc limit 1`
    );
    expect(rows[0]).toEqual({ actor_id: viewerClient, action: "credential.reveal" });
  });

  it("recusa registrar evento de credencial sem acesso", async () => {
    await expect(
      as(db, "authenticated", viewerClient, (tx) =>
        tx.query(`select public.log_vault_event('credential.reveal', $1)`, [credB])
      )
    ).rejects.toThrow(/sem acesso/);
  });

  it("é imutável, até para o service_role", async () => {
    await expect(
      as(db, "service_role", null, (tx) => tx.query(`delete from public.audit_logs`))
    ).rejects.toThrow(/somente-inserção/);
    await expect(
      as(db, "service_role", null, (tx) => tx.query(`update public.audit_logs set action = 'x.y'`))
    ).rejects.toThrow(/somente-inserção/);
  });
});

describe("auditoria e exclusão de usuários", () => {
  it("excluir um usuário mantém o histórico (autor fica nulo)", async () => {
    const temp = await createAuthUser(db, "temp@x.com");
    await db.query(
      `insert into public.audit_logs (organization_id, actor_id, action) values ($1, $2, 'auth.login')`,
      [org, temp]
    );
    await db.query(`delete from auth.users where id = $1`, [temp]);
    const { rows } = await db.query<{ n: number }>(
      `select count(*)::int as n from public.audit_logs where action = 'auth.login' and actor_id is null`
    );
    expect(rows[0].n).toBeGreaterThan(0);
  });

  it("continua proibido trocar o autor por outra pessoa", async () => {
    await expect(
      as(db, "service_role", null, (tx) =>
        tx.query(`update public.audit_logs set actor_id = $1 where actor_id is null`, [master1])
      )
    ).rejects.toThrow(/somente-inserção/);
  });
});

describe("convites", () => {
  it("aceita uma vez, aplica escopo e recusa reuso", async () => {
    const invited = await createAuthUser(db, "novo@cliente.com");
    const hash = "b".repeat(64);
    await as(db, "authenticated", master1, (tx) =>
      tx.query(
        `insert into public.invitations (organization_id, email, role, client_ids, token_hash, expires_at, invited_by)
         values ($1, 'novo@cliente.com', 'viewer', array[$2]::uuid[], $3, now() + interval '1 day', $4)`,
        [org, clientB, hash, master1]
      )
    );
    await as(db, "service_role", null, (tx) =>
      tx.query(`select public.accept_invitation($1, $2, 'Novo', 'novo')`, [hash, invited])
    );
    await as(db, "authenticated", invited, async (tx) => {
      const { rows } = await tx.query<{ id: string }>(`select id from public.credentials`);
      expect(rows.map((r) => r.id)).toEqual([credB]);
    });
    await expect(
      as(db, "service_role", null, (tx) =>
        tx.query(`select public.accept_invitation($1, $2, 'Novo', 'novo2')`, [hash, invited])
      )
    ).rejects.toThrow(/inválido ou expirado/);
  });

  it("recusa convite expirado", async () => {
    const other = await createAuthUser(db, "outro@x.com");
    const hash = "c".repeat(64);
    await db.query(
      `insert into public.invitations (organization_id, role, token_hash, expires_at)
       values ($1, 'viewer', $2, now() - interval '1 minute')`,
      [org, hash]
    );
    await expect(
      as(db, "service_role", null, (tx) =>
        tx.query(`select public.accept_invitation($1, $2, 'X', 'outro')`, [hash, other])
      )
    ).rejects.toThrow(/inválido ou expirado/);
  });

  it("visualizador não cria convites", async () => {
    await expect(
      as(db, "authenticated", viewerClient, (tx) =>
        tx.query(
          `insert into public.invitations (organization_id, email, role, token_hash, expires_at, invited_by)
           values ($1, 'x@x.com', 'master', $2, now() + interval '1 day', $3)`,
          [org, "d".repeat(64), viewerClient]
        )
      )
    ).rejects.toThrow(/row-level security/);
  });
});

describe("financeiro e chaves", () => {
  it("não aceita pagamento 'pago' sem data de pagamento", async () => {
    await expect(
      as(db, "authenticated", master1, async (tx) => {
        const cat = (
          await tx.query<{ id: string }>(`select id from public.payment_categories limit 1`)
        ).rows[0].id;
        await tx.query(
          `insert into public.payments (organization_id, category_id, description, amount_cents, due_on, status)
           values ($1, $2, 'Hospedagem', 1990, current_date, 'paid')`,
          [org, cat]
        );
      })
    ).rejects.toThrow(/check constraint/);
  });

  it("usuário não grava chave em nome de outro", async () => {
    await expect(
      as(db, "authenticated", viewerClient, (tx) =>
        tx.query(
          `insert into public.user_keys (user_id, organization_id, public_key, encrypted_private_key, kdf)
           values ($1, $2, '{"kty":"EC","crv":"P-256"}', 'v1.x', '{"algorithm":"argon2id","salt":"x"}')`,
          [master1, org]
        )
      )
    ).rejects.toThrow(/row-level security/);
  });

  it("recusa chave pública que contenha a parte privada", async () => {
    await expect(
      as(db, "authenticated", viewerClient, (tx) =>
        tx.query(
          `insert into public.user_keys (user_id, organization_id, public_key, encrypted_private_key, kdf)
           values ($1, $2, '{"kty":"EC","crv":"P-256","d":"segredo"}', 'v1.x', '{"algorithm":"argon2id","salt":"x"}')`,
          [viewerClient, org]
        )
      )
    ).rejects.toThrow(/check constraint/);
  });

  it("excluir a organização inteira leva os membros junto", async () => {
    const orgX = (
      await db.query<{ id: string }>(`insert into public.organizations (name) values ('Para excluir') returning id`)
    ).rows[0].id;
    const dono = await createAuthUser(db, "dono-x@x.com");
    await addMember(dono, "master", orgX);
    await db.query(`delete from public.organizations where id = $1`, [orgX]);
    const { rows } = await db.query<{ n: number }>(
      `select count(*)::int as n from public.organization_members where organization_id = $1`,
      [orgX]
    );
    expect(rows[0].n).toBe(0);
  });

  it("não remove o último mestre", async () => {
    const org3 = (
      await db.query<{ id: string }>(`insert into public.organizations (name) values ('Solo') returning id`)
    ).rows[0].id;
    const solo = await createAuthUser(db, "solo@x.com");
    await addMember(solo, "master", org3);
    await expect(
      db.query(`delete from public.organization_members where user_id = $1`, [solo])
    ).rejects.toThrow(/pelo menos um administrador/);
  });
});

describe("PINs de acesso", () => {
  it("ninguém além do servidor lê ou grava a tabela de PINs", async () => {
    for (const role of ["anon", "authenticated"] as const) {
      await expect(
        as(db, role, role === "anon" ? null : master1, (tx) => tx.query(`select * from public.auth_pins`))
      ).rejects.toThrow(/permission denied/);
      await expect(
        as(db, role, role === "anon" ? null : master1, (tx) =>
          tx.query(`update public.auth_pins set failed_attempts = 0`)
        )
      ).rejects.toThrow(/permission denied/);
    }
  });

  it("nomes de usuário são únicos e só aceitam o formato permitido", async () => {
    await expect(
      db.query(`update public.profiles set username = 'Nome Com Espaço' where id = $1`, [master1])
    ).rejects.toThrow(/check constraint/);
    await db.query(`update public.profiles set username = 'edigar' where id = $1`, [master1]);
    await expect(
      db.query(`update public.profiles set username = 'edigar' where id = $1`, [master2])
    ).rejects.toThrow(/unique/);
  });
});

describe("mídia kit (storage)", () => {
  const put = (tx: { query: PGlite["query"] }, name: string) =>
    tx.query(`insert into storage.objects (bucket_id, name) values ('midia-kit', $1)`, [name]);

  it("mestre envia arquivos na pasta do cliente", async () => {
    await as(db, "authenticated", master1, async (tx) => {
      await put(tx, `${clientA}/logos/logo.png`);
      await put(tx, `${clientB}/videos/video.mp4`);
    });
  });

  it("visualizador vê só o mídia kit do cliente liberado", async () => {
    await as(db, "authenticated", viewerClient, async (tx) => {
      const { rows } = await tx.query<{ name: string }>(`select name from storage.objects`);
      expect(rows.map((r) => r.name)).toEqual([`${clientA}/logos/logo.png`]);
    });
  });

  it("visualizador não envia nem apaga", async () => {
    await expect(
      as(db, "authenticated", viewerClient, (tx) => put(tx, `${clientA}/logos/invasor.png`))
    ).rejects.toThrow(/row-level security/);
    const del = await as(db, "authenticated", viewerClient, (tx) =>
      tx.query(`delete from storage.objects where bucket_id = 'midia-kit'`)
    );
    expect(del.affectedRows).toBe(0);
  });

  it("recusa caminho fora do padrão <cliente>/... e cliente de outra organização", async () => {
    await expect(
      as(db, "authenticated", master1, (tx) => put(tx, `sem-cliente/arquivo.png`))
    ).rejects.toThrow(/row-level security/);
    const outsider = await createAuthUser(db, "dono2@outra.com");
    const org2 = (
      await db.query<{ id: string }>(`insert into public.organizations (name) values ('Agência 2') returning id`)
    ).rows[0].id;
    await addMember(outsider, "master", org2);
    await expect(
      as(db, "authenticated", outsider, (tx) => put(tx, `${clientA}/logos/x.png`))
    ).rejects.toThrow(/row-level security/);
  });
});
