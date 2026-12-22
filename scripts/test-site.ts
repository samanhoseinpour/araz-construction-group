import { type ChildProcess, spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { neonConfig } from "@neondatabase/serverless";

import { addTestAdmin, startTestDb, testEnv } from "./test-db";

const NEXT = "node_modules/next/dist/bin/next";

/**
 * "forged" sends a cookie that looks like a sign-in and is not one. Without
 * any cookie proxy.ts turns people away before the page's own check runs, so
 * only a forged one shows that the check is there.
 */
export type Visitor = "nobody" | "forged" | "editor";

export type TestSite = Awaited<ReturnType<typeof startTestSite>>;

/** Builds the real site on a test database, starts it and signs in. */
export async function startTestSite({ seed }: { seed(): Promise<void> }) {
  const db = await startTestDb({ migrations: "drizzle" });
  const mediaDir = await mkdtemp(join(tmpdir(), "test-media-"));
  let server: ChildProcess | undefined;
  async function stop() {
    server?.kill();
    await db.close();
    await rm(mediaDir, { recursive: true });
  }

  try {
    const admin = await addTestAdmin(db.pg);
    const port = await freePort();
    const base = `http://127.0.0.1:${port}`;
    const env = {
      ...process.env,
      ...testEnv({ endpoint: db.endpoint, base, mediaDir }),
    };

    // The tests use the site's own queries, against the same database.
    process.env.DATABASE_URL = env.DATABASE_URL;
    neonConfig.fetchEndpoint = () => db.endpoint;
    await seed();

    await build(env);
    server = spawn(
      process.execPath,
      [NEXT, "start", "-p", `${port}`, "-H", "127.0.0.1"],
      { env, stdio: ["ignore", "ignore", "inherit"] },
    );
    await untilUp(base, server);

    const cookies: Record<Visitor, string> = {
      nobody: "",
      forged: "better-auth.session_token=forged.forged",
      editor: await signIn(base, admin),
    };

    const request = (path: string, as: Visitor, init: RequestInit = {}) =>
      fetch(base + path, {
        redirect: "manual",
        ...init,
        headers: { ...init.headers, cookie: cookies[as] },
      });

    const actions = await actionIds();
    /** Calls a server action on a page the way the browser does. */
    const call = (as: Visitor, name: string, page: string, args: unknown[]) => {
      if (!actions[name]) throw new Error(`There is no action ${name}.`);
      return request(page, as, {
        method: "POST",
        headers: {
          "next-action": actions[name],
          accept: "text/x-component",
          "content-type": "text/plain;charset=UTF-8",
          origin: base,
        },
        body: JSON.stringify(args),
      });
    };

    return {
      base,
      mediaDir,
      stop,
      request,
      /** What the action answers the signed-in editor. */
      async act(name: string, page: string, ...args: unknown[]) {
        const response = await call("editor", name, page, args);
        const answer = /^1:(.*)$/m.exec(await response.text())?.[1];
        if (!answer || answer.startsWith("E"))
          throw new Error(`${name} failed: ${response.status} ${answer}`);
        return answer === '"$undefined"' ? undefined : JSON.parse(answer);
      },
      /** Where the action sends someone who isn't signed in. */
      async actSignedOut(as: Visitor, name: string, page: string, ...args: unknown[]) {
        const response = await call(as, name, page, args);
        return response.headers.get("x-action-redirect");
      },
      async get(path: string, as: Visitor = "nobody") {
        const response = await request(path, as);
        return {
          status: response.status,
          location: response.headers.get("location"),
          headers: response.headers,
          html: await response.text(),
        };
      },
      dropDatabase() {
        db.away = true;
      },
      restoreDatabase() {
        db.away = false;
      },
    };
  } catch (error) {
    // Whatever stays open would keep the test run from ever ending.
    await stop();
    throw error;
  }
}

async function freePort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((ready) => probe.listen(0, "127.0.0.1", ready));
  const { port } = probe.address() as AddressInfo;
  await new Promise((closed) => probe.close(closed));
  return port;
}

async function build(env: NodeJS.ProcessEnv): Promise<void> {
  const child = spawn(process.execPath, [NEXT, "build"], { env });
  let output = "";
  child.stdout.on("data", (chunk) => (output += chunk));
  child.stderr.on("data", (chunk) => (output += chunk));
  const code = await new Promise((exit) => child.on("exit", exit));
  if (code !== 0) throw new Error(`The build failed:\n${output.slice(-4000)}`);
}

/** Next gives each action a random id per build; this finds them by name. */
async function actionIds(): Promise<Record<string, string>> {
  const { node } = JSON.parse(
    await readFile(".next/server/server-reference-manifest.json", "utf8"),
  ) as { node: Record<string, { exportedName: string }> };
  return Object.fromEntries(
    Object.entries(node).map(([id, { exportedName }]) => [exportedName, id]),
  );
}

async function untilUp(base: string, server: ChildProcess): Promise<void> {
  while (server.exitCode === null) {
    const up = await fetch(base).catch(() => null);
    if (up) return;
    await new Promise((again) => setTimeout(again, 200));
  }
  throw new Error("The test site stopped before it answered.");
}

async function signIn(
  base: string,
  admin: { email: string; password: string },
): Promise<string> {
  const response = await fetch(`${base}/api/auth/sign-in/email`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: base,
      "x-forwarded-for": "127.0.0.1",
    },
    body: JSON.stringify(admin),
  });
  if (!response.ok) throw new Error(`Signing in gave ${response.status}.`);
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
}
