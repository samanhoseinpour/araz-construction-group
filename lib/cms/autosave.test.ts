import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, mock, test } from "node:test";

import { startPage } from "@/content/page-starters";

import { createAutosave, pickUp, type SaveState } from "./autosave";
import { readRecord } from "./record";
import { rememberPlace, takePlace } from "./return-to";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

/** Moves the clock. Whatever was under way settles before and after. */
async function tick(ms: number) {
  await new Promise(setImmediate);
  mock.timers.tick(ms);
  await new Promise(setImmediate);
}

/** Starts at revision 1. The server gives these answers in turn, then "ok". */
function setup(answers: ("down" | "clash" | "wait" | "invalid" | "deleted")[]) {
  const saves: [text: string, rev: number][] = [];
  const states: SaveState[] = [];
  let finish = () => {};
  const auto = createAutosave<string>({
    rev: 1,
    async save(text, rev) {
      saves.push([text, rev]);
      const answer = answers.shift();
      if (answer === "down") throw new Error("offline");
      if (answer === "clash")
        return { ok: false, reason: "changed", rev: 7, by: "Someone" };
      if (answer === "invalid" || answer === "deleted")
        return { ok: false, reason: answer };
      if (answer === "wait")
        await new Promise<void>((done) => (finish = done));
      return { ok: true, rev: rev + 1 };
    },
    onState: (state) => states.push(state),
  });
  return { auto, saves, states, finish: () => finish() };
}

test("waits a second after the last change, then saves once", async () => {
  const { auto, saves, states } = setup([]);
  auto.change("a");
  await tick(900);
  auto.change("b");
  await tick(999);
  assert.deepEqual(saves, []);
  await tick(1);
  assert.deepEqual(saves, [["b", 1]]);
  assert.deepEqual(states, ["saving", "saved"]);
  assert.equal(auto.rev(), 2);
});

test("never runs two saves at once, and the newest text goes next", async () => {
  const { auto, saves, states, finish } = setup(["wait"]);
  auto.change("a");
  await tick(1000);
  auto.change("b");
  auto.change("c");
  await tick(5000);
  assert.deepEqual(saves, [["a", 1]]);
  finish();
  await tick(1000);
  assert.deepEqual(saves, [
    ["a", 1],
    ["c", 2],
  ]);
  assert.deepEqual(states, ["saving", "saved"], "not saved until all of it is");
});

test("when the connection drops it tries again after 2 and 4 seconds, with the newest text", async () => {
  const { auto, saves, states } = setup(["down", "down"]);
  auto.change("a");
  await tick(1000);
  auto.change("b");
  await tick(1999);
  assert.equal(saves.length, 1);
  await tick(1);
  await tick(3999);
  assert.equal(saves.length, 2);
  await tick(1);
  assert.deepEqual(saves, [
    ["a", 1],
    ["b", 1],
    ["b", 1],
  ]);
  assert.deepEqual(states, ["saving", "retrying", "saved"]);
});

test("a long outage is tried every 30 seconds", async () => {
  const { auto, saves } = setup(Array(9).fill("down"));
  auto.change("a");
  for (const wait of [1000, 2000, 4000, 8000, 16_000, 30_000]) await tick(wait);
  assert.equal(saves.length, 6);
  await tick(29_999);
  assert.equal(saves.length, 6);
  await tick(1);
  assert.equal(saves.length, 7);
});

test("stops when another window saved first, until told which version wins", async () => {
  const { auto, saves, states } = setup(["clash"]);
  auto.change("a");
  await tick(1000);
  auto.change("b");
  await tick(60_000);
  assert.equal(saves.length, 1);
  assert.equal(states.at(-1), "changed");
  assert.equal(await auto.flush(), false);
  assert.equal(saves.length, 1, "nor when asked to save now");
  assert.equal(await auto.keepMine(), true);
  assert.deepEqual(saves.at(-1), ["b", 7]);
});

test("a draft the server refuses waits for the next change", async () => {
  for (const answer of ["invalid", "deleted"] as const) {
    const { auto, saves, states } = setup([answer]);
    auto.change("a");
    await tick(60_000);
    assert.equal(saves.length, 1);
    assert.equal(states.at(-1), answer);
    auto.change("b");
    await tick(1000);
    assert.equal(states.at(-1), "saved");
  }
});

test("flush saves now and says whether it worked", async () => {
  const good = setup([]);
  assert.equal(await good.auto.flush(), true);
  good.auto.change("a");
  assert.equal(await good.auto.flush(), true);
  assert.deepEqual(good.saves, [["a", 1]]);
  const bad = setup(["down"]);
  bad.auto.change("a");
  assert.equal(await bad.auto.flush(), false);
});

test("flush takes along what is typed while it runs", async () => {
  const { auto, saves, finish } = setup(["wait"]);
  auto.change("a");
  const flushed = auto.flush();
  auto.change("b");
  finish();
  assert.equal(await flushed, true);
  assert.deepEqual(saves, [
    ["a", 1],
    ["b", 2],
  ]);
});

test("leaving saves the last words once, and stops trying", async () => {
  const { auto, saves } = setup(["down"]);
  auto.change("a");
  auto.stop();
  await tick(60_000);
  assert.deepEqual(saves, [["a", 1]]);
});

const record = startPage({
  start: "city",
  title: "Tustin",
  path: "/areas/tustin",
});

test("text kept from before is saved on the revision it was typed on", async () => {
  const { auto, saves, states } = setup(["clash"]);
  auto.restore("kept", 0);
  await tick(1000);
  assert.deepEqual(saves, [["kept", 0]]);
  assert.deepEqual(states, ["saving", "changed"]);
});

test("text from a signed-out tab comes back", () => {
  const saved = readRecord(record);
  const edited = { ...record, seo: { ...record.seo, title: "Tustin work" } };
  assert.equal(pickUp(null, saved), null);
  assert.deepEqual(pickUp({ rev: 4, record: edited }, saved), {
    rev: 4,
    record: readRecord(edited),
  });

  // It did save, only the answer was lost. The database keeps another order,
  // and the server took the soft hyphen out.
  const { path, seo, sections } = record;
  const title = `${seo.title}\u00ad`;
  const same = { sections, seo: { ...seo, title }, path };
  assert.equal(pickUp({ rev: 4, record: same }, saved), null);

  for (const junk of ["x", {}, { rev: "4", record: edited }, { rev: 4 }])
    assert.equal(pickUp(junk, saved), null);
});

test("signing in returns only to a page being edited, and only once", () => {
  const stored = new Map<string, string>();
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
      removeItem: (key: string) => stored.delete(key),
    },
  });
  const editor = `/admin/edit/${randomUUID()}`;
  rememberPlace(editor);
  assert.equal(takePlace("/admin/submissions"), editor);
  assert.equal(takePlace("/admin/submissions"), "/admin/submissions");
  rememberPlace(editor);
  rememberPlace(null);
  assert.equal(takePlace("/admin"), "/admin");
  for (const bad of [
    "https://evil.example",
    "//evil.example",
    "/admin/edit/1",
    `${editor}/../x`,
    `${editor}\n`,
  ]) {
    rememberPlace(bad);
    assert.equal(takePlace("/admin"), "/admin", bad);
  }
  Reflect.deleteProperty(globalThis, "sessionStorage");
  rememberPlace(editor);
  assert.equal(takePlace("/admin"), "/admin", "without storage");
});
