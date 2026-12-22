import assert from "node:assert/strict";
import { after, before, test } from "node:test";

import { neonConfig } from "@neondatabase/serverless";

import { startPage } from "../../content/page-starters";
import { startTestDb } from "../../scripts/test-db";
import type { PageRecord } from "../cms/record";
import {
  createDoc,
  getDoc,
  getVersion,
  listDocs,
  listVersions,
  publishDoc,
  readPublished,
  restoreDoc,
  saveDraft,
  takeOffline,
} from "./content";
import { addPhoto, deletePhoto, describePhoto, listPhotos } from "./media";

let db: Awaited<ReturnType<typeof startTestDb>>;

before(async () => {
  db = await startTestDb({ migrations: "drizzle" });
  process.env.DATABASE_URL = "postgres://u:p@db.test.invalid/x";
  neonConfig.fetchEndpoint = () => db.endpoint;
});
after(() => db.close());

const page = (path: string, title: string) =>
  startPage({ start: "blank", title, path });
const make = (path: string, title: string) =>
  createDoc({ record: page(path, title), by: "R" });
const save = (id: string, rev: number, record: PageRecord) =>
  saveDraft({ id, rev, record, by: "R" });

/** Publishes, and gives the addresses without the time stamp. */
async function publish(id: string, rev: number) {
  const done = await publishDoc({ id, rev, by: "R" });
  if (!done || done === "taken") return done;
  assert.match(done.mark, /^\d{13}$/);
  return { path: done.path, previous: done.previous };
}

async function live(path: string, title: string) {
  const id = await make(path, title);
  assert.deepEqual(await publish(id, 1), { path, previous: null });
  return id;
}

const forwards = async () => (await readPublished()).forwards;
const count = async (query: string) =>
  (await db.pg.query<{ n: number }>(`select count(*)::int n from ${query}`))
    .rows[0].n;

test("saving, publishing and renaming", async (t) => {
  const id = await make("/a", "one");
  assert.deepEqual(await publish(id, 1), { path: "/a", previous: null });

  await t.test("clashing save and publish are refused", async () => {
    assert.equal(await save(id, 1, page("/b", "two")), 2);
    assert.equal(await save(id, 1, page("/x", "stale window")), null);
    assert.equal(await publish(id, 1), null);
  });
  await t.test("a new address forwards the old one", async () => {
    assert.deepEqual(await publish(id, 2), { path: "/b", previous: "/a" });
    assert.deepEqual(await forwards(), { "/a": "/b" });
  });
  await t.test("chain flattened", async () => {
    await save(id, 2, page("/c", "three"));
    await publish(id, 3);
    assert.deepEqual(await forwards(), { "/a": "/c", "/b": "/c" });
  });
  await t.test("renaming back leaves no loop", async () => {
    await save(id, 3, page("/a", "back"));
    await publish(id, 4);
    assert.deepEqual(await forwards(), { "/b": "/a", "/c": "/a" });
  });
  await t.test("a taken address is reported, not thrown", async () => {
    assert.equal(await publish(await make("/a", "second"), 1), "taken");
  });
  await t.test("one version per publish, none for refused ones", async () => {
    assert.equal(await count("content_versions"), 4);
    assert.equal(await count("content_docs where published is not null"), 1);
    const versions = await listVersions(id);
    assert.equal(versions.length, 4);
    assert.equal(versions[0].by, "R");
    assert.ok(versions[0].at >= versions[3].at);
    const first = await getVersion(id, versions[3].id);
    assert.deepEqual((first as PageRecord).seo.title, "one");
    assert.equal(await getVersion(crypto.randomUUID(), versions[3].id), null);
  });
  await t.test("a page takes over an address that used to forward", async () => {
    assert.deepEqual(await publish(await make("/c", "third"), 1), {
      path: "/c",
      previous: null,
    });
    assert.deepEqual(await forwards(), { "/b": "/a" });
  });
  await t.test("emoji and quotes come back as they were typed", async () => {
    const title = "Crew 👷‍♀️ “quotes” – ok";
    assert.equal(await save(id, 4, page("/a", title)), 5);
    assert.equal(((await getDoc(id))!.draft as PageRecord).seo.title, title);
  });
});

test("offline, delete and restore", async (t) => {
  const start = await forwards();
  const off = (id: string, forwardTo: string | null, remove = false) =>
    takeOffline({ id, by: "R", forwardTo, remove });
  const state = async (id: string) => {
    const { key, published, deletedAt } = (await getDoc(id))!;
    return { key, live: published !== null, gone: deletedAt !== null };
  };
  const id = await live("/m", "one");
  await save(id, 1, page("/n", "two"));
  await publish(id, 2);

  await t.test("older addresses follow to the new target", async () => {
    assert.deepEqual(await off(id, "/hub"), { path: "/n" });
    const expected = { ...start, "/m": "/hub", "/n": "/hub" };
    assert.deepEqual(await forwards(), expected);
    const offline = { key: null, live: false, gone: false };
    assert.deepEqual(await state(id), offline);
  });
  await t.test("back online: its own address stops forwarding", async () => {
    await publish(id, 2);
    assert.deepEqual(await forwards(), { ...start, "/m": "/hub" });
  });
  await t.test("a deleted page can't be deleted, saved or published", async () => {
    assert.deepEqual(await off(id, null, true), { path: "/n" });
    assert.deepEqual(await forwards(), { ...start, "/m": "/hub" });
    const gone = { key: null, live: false, gone: true };
    assert.deepEqual(await state(id), gone);
    assert.equal(await off(id, null, true), null);
    assert.equal(await save(id, 2, page("/n", "three")), null);
    assert.equal(await publish(id, 2), null);
  });
  await t.test("it comes back as a draft", async () => {
    assert.equal(await restoreDoc({ id, by: "R" }), true);
    assert.equal(await restoreDoc({ id, by: "R" }), false);
    const draft = { key: null, live: false, gone: false };
    assert.deepEqual(await state(id), draft);
  });
  await t.test("a never-live page adds no forwarding", async () => {
    const draft = await make("/draft", "never live");
    assert.deepEqual(await off(draft, "/hub", true), { path: null });
    assert.deepEqual(await forwards(), { ...start, "/m": "/hub" });
  });
  await t.test("no forwarding is left pointing at a page that is gone", async () => {
    const other = await live("/o", "x");
    await save(other, 1, page("/p", "x"));
    await publish(other, 2);
    await off(other, null);
    assert.deepEqual(await forwards(), { ...start, "/m": "/hub" });
  });
});

test("the list and the public copy", async (t) => {
  await db.pg.exec("delete from content_docs; delete from redirects");
  await make("/only-draft", "DRAFT ONLY");
  await live("/up-to-date", "Up to date");
  const edited = await live("/edited", "Edited since");
  await save(edited, 1, page("/edited", "EDITED DRAFT ONLY"));
  const reverted = await live("/reverted", "Changed and put back");
  const { draft } = (await getDoc(reverted))!;
  await save(reverted, 1, page("/reverted", "Something else"));
  await save(reverted, 2, draft as PageRecord);
  const deleted = await live("/deleted", "DELETED PAGE");
  await takeOffline({ id: deleted, by: "R", forwardTo: null, remove: true });
  const untitled = await make("/untitled", " ");

  await t.test("the list shows what state each page is in", async () => {
    const all = await listDocs({ view: "all" });
    const states = Object.fromEntries(
      all.map(({ title, status }) => [title, status]),
    );
    assert.deepEqual(states, {
      "DRAFT ONLY": "draft",
      "Up to date": "live",
      "EDITED DRAFT ONLY": "changed",
      "Changed and put back": "live",
      "Untitled page": "draft",
    });
    assert.equal(all[0].id, untitled, "newest change first");
    const { path, livePath, updatedBy, updatedAt } = all.at(-1)!;
    assert.deepEqual([path, livePath, updatedBy], ["/only-draft", null, "R"]);
    assert.ok(updatedAt instanceof Date);
  });
  await t.test("each tab lists its own pages", async () => {
    const titles = async (...args: Parameters<typeof listDocs>) =>
      (await listDocs(...args)).map(({ title }) => title).sort();
    assert.deepEqual(await titles({ view: "live" }), [
      "Changed and put back",
      "EDITED DRAFT ONLY",
      "Up to date",
    ]);
    assert.deepEqual(await titles({ view: "drafts" }), [
      "DRAFT ONLY",
      "Untitled page",
    ]);
    assert.deepEqual(await titles({ view: "deleted" }), ["DELETED PAGE"]);
    const found = { view: "all", q: "UP TO" } as const;
    assert.deepEqual(await titles(found), ["Up to date"]);
    assert.deepEqual(await titles({ ...found, q: "/rever" }), [
      "Changed and put back",
    ]);
    assert.deepEqual(await titles({ ...found, q: "%" }), []);
  });
  await t.test(
    "published reading never includes drafts or deleted pages",
    async () => {
      const { pages } = await readPublished();
      assert.deepEqual(
        pages.map(({ path }) => path),
        ["/edited", "/reverted", "/up-to-date"],
      );
      assert.match(pages[0].mark, /^\d{13}$/);
      assert.doesNotMatch(JSON.stringify(pages), /DRAFT ONLY|DELETED PAGE/);
    },
  );
  await t.test("the version in the public copy is the one publishing gave", async () => {
    const id = await make("/marked", "Marked");
    const done = await publishDoc({ id, rev: 1, by: "R" });
    const { pages } = await readPublished();
    const found = pages.find(({ path }) => path === "/marked");
    assert.equal(found?.mark, (done as { mark: string }).mark);
  });
});

test("photos", async (t) => {
  const files = {
    draft: "in-draft-11111111.avif",
    history: "in-history-22222222.avif",
    deleted: "in-deleted-44444444.avif",
    unused: "unused-33333333.avif",
  };
  for (const file of Object.values(files))
    await addPhoto({
      file,
      bytes: 100_000,
      width: 1600,
      height: 900,
      blurData: "data:image/jpeg;base64,AAAA",
      createdBy: "R",
    });
  const withPhoto = (path: string, title: string, file: string) => {
    const record = page(path, title);
    const block = {
      id: "p001",
      type: "photo" as const,
      props: {
        photo: { src: `/media/${file}`, alt: "x" },
        shape: "wide" as const,
        caption: "",
      },
    };
    (record.sections[1].props as { column1: unknown[] }).column1 = [block];
    return record;
  };
  const drafted = await createDoc({
    record: withPhoto("/uses", "Uses it", files.draft),
    by: "R",
  });
  const once = await createDoc({
    record: withPhoto("/used-once", "Used it once", files.history),
    by: "R",
  });
  await publish(once, 1);
  await save(once, 1, page("/used-once", "Used it once"));
  await publish(once, 2);
  const gone = await createDoc({
    record: withPhoto("/gone", "Gone", files.deleted),
    by: "R",
  });
  await takeOffline({ id: gone, by: "R", forwardTo: null, remove: true });

  await t.test("the library says where each photo is used", async () => {
    await describePhoto(files.unused, "A crane at dusk");
    const photos = await listPhotos();
    const uses = Object.fromEntries(
      photos.map(({ file, usedOn, inHistory }) => [file, { usedOn, inHistory }]),
    );
    assert.deepEqual(uses, {
      [files.draft]: {
        usedOn: [{ id: drafted, title: "Uses it", deleted: false }],
        inHistory: false,
      },
      [files.history]: { usedOn: [], inHistory: true },
      [files.deleted]: {
        usedOn: [{ id: gone, title: "Gone", deleted: true }],
        inHistory: false,
      },
      [files.unused]: { usedOn: [], inHistory: false },
    });
    const unused = photos.find(({ file }) => file === files.unused);
    assert.equal(unused?.alt, "A crane at dusk");
  });
  await t.test(
    "a photo in use, or in an old version, can't be deleted",
    async () => {
      assert.equal(await deletePhoto(files.draft), false);
      assert.equal(await deletePhoto(files.history), false);
      assert.equal(await deletePhoto(files.deleted), false);
      assert.equal(await deletePhoto(files.unused), true);
      assert.equal((await listPhotos()).length, 3);
    },
  );
});
