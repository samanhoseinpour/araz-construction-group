import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { resolve } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { hashPassword } from "better-auth/crypto";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

type Query = { query: string; params: unknown[] };

// The Neon driver reads and writes every value as text.
const asIs = new Proxy({}, { get: () => (value: string) => value });

/**
 * A throwaway Postgres on this machine that answers the way Neon's HTTP
 * endpoint does, so the real driver and the real queries run against it.
 * Without `dir` it lives in memory.
 */
export async function startTestDb({
  dir,
  port = 0,
  migrations,
}: { dir?: string; port?: number; migrations?: string } = {}) {
  const pg = new PGlite({ dataDir: dir, extensions: { pg_trgm } });
  if (migrations) await migrate(drizzle(pg), { migrationsFolder: migrations });

  const run = async (on: Pick<PGlite, "query">, { query, params }: Query) => {
    const result = await on.query(query, params, {
      rowMode: "array",
      parsers: asIs,
      serializers: asIs,
    });
    return {
      command: "",
      rowCount: result.affectedRows || result.rows.length,
      rowAsArray: true,
      fields: result.fields.map(({ name, dataTypeID }) => ({
        name,
        dataTypeID,
      })),
      rows: result.rows,
    };
  };
  const answer = (sent: Query | { queries: Query[] }) =>
    "queries" in sent
      ? pg.transaction(async (tx) => {
          const results = [];
          for (const one of sent.queries) results.push(await run(tx, one));
          return { results };
        })
      : run(pg, sent);

  const server = createServer(async (request, response) => {
    if (db.away) return void request.socket.destroy();
    response.setHeader("content-type", "application/json");
    try {
      let body = "";
      for await (const chunk of request) body += chunk;
      response.end(JSON.stringify(await answer(JSON.parse(body))));
    } catch (error) {
      const { message, code, constraint } = error as Record<string, string>;
      response.statusCode = 400;
      response.end(JSON.stringify({ message, code, constraint }));
    }
  });
  await new Promise<void>((ready) => server.listen(port, "127.0.0.1", ready));

  const db = {
    pg,
    endpoint: `http://127.0.0.1:${(server.address() as AddressInfo).port}/sql`,
    /** While true every connection drops, the way an outage looks. */
    away: false,
    async close() {
      server.close();
      await pg.close();
    },
  };
  return db;
}

/** Accounts come only from the seed script, which must not run against this. */
export async function addTestAdmin(pg: PGlite) {
  const email = "editor@example.test";
  const password = "test-password-only-1";
  await pg.query(
    `insert into "user" (id, name, email, email_verified, role, updated_at)
     values ('u1', 'Test Editor', $1, true, 'admin', now()) on conflict do nothing`,
    [email],
  );
  await pg.query(
    `insert into account (id, account_id, provider_id, user_id, password, updated_at)
     values ('a1', 'u1', 'credential', 'u1', $1, now()) on conflict do nothing`,
    [await hashPassword(password)],
  );
  return { email, password };
}

/** Made-up settings, so nothing the site does can reach a real service. */
export function testEnv({
  endpoint,
  base,
  mediaDir,
}: {
  endpoint: string;
  base: string;
  mediaDir: string;
}): Record<string, string> {
  return {
    DATABASE_URL: "postgres://u:p@db.test.invalid/x",
    TEST_DB_ENDPOINT: endpoint,
    NODE_OPTIONS: `--import=${resolve("scripts/test-fetch.mjs")}`,
    BETTER_AUTH_URL: base,
    BETTER_AUTH_SECRET: "only-for-the-test-site-0123456789abcdef",
    RATE_LIMIT_SECRET: "only-for-the-test-site",
    RESEND_API_KEY: "",
    MEDIA_DIR: mediaDir,
    BLOB_READ_WRITE_TOKEN: "",
    BLOB_STORE_ID: "",
    // New for every run, as it is for every deploy: saved content is keyed by it.
    VERCEL_DEPLOYMENT_ID: `test-${Date.now()}`,
    NEXT_TELEMETRY_DISABLED: "1",
  };
}
