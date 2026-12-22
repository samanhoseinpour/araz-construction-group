import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";

import { addTestAdmin, startTestDb, testEnv } from "./test-db";

/**
 * Runs a command with the site pointed at a test database on this machine.
 * With --keep it lives in .test-db and stays; without, it is gone afterwards.
 */
const args = process.argv.slice(2);
const keep = args[0] === "--keep";
const [command, ...rest] = keep ? args.slice(1) : args;
const base = "http://localhost:3100";
const mediaDir = ".test-db/media";

if (keep) await mkdir(mediaDir, { recursive: true });
const db = await startTestDb({
  dir: keep ? ".test-db/data" : undefined,
  migrations: "drizzle",
});
if (keep) {
  const { email, password } = await addTestAdmin(db.pg);
  console.log(`
  Test site: ${base}/admin
  Sign in:   ${email}
  Password:  ${password}
  Nothing you do there reaches the real site.
`);
}

const child = spawn(command, rest, {
  stdio: "inherit",
  env: { ...process.env, ...testEnv({ endpoint: db.endpoint, base, mediaDir }) },
});
// Ctrl+C reaches the command too. Wait for it, then close the database.
process.on("SIGINT", () => {});
child.on("exit", async (code) => {
  await db.close();
  process.exit(code ?? 1);
});
