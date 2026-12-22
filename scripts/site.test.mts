import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";

import sharp from "sharp";

import { faqTopics } from "../content/faq";
import { newSection, startPage } from "../content/page-starters";
import { newId } from "../lib/cms/edit";
import { emptyValue, type Field, type Fields } from "../lib/cms/fields";
import { pageTitle, type PageRecord, parseDraft, readRecord } from "../lib/cms/record";
import { type Section, sectionDefs } from "../lib/cms/sections";
import {
  createDoc,
  getDoc,
  listDocs,
  listVersions,
  publishDoc,
  saveDraft,
} from "../lib/db/content";
import { startTestSite, type TestSite, type Visitor } from "./test-site";

let site: TestSite;
/** The ids of pages that tests work on, by address. */
const ids: Record<string, string> = {};

/** A page with a heading, one line of text and a description. */
function page(path: string, title: string, noindex = false): PageRecord {
  const { sections } = startPage({ start: "blank", title, path });
  const statement = newSection("statement");
  Object.assign(statement.props, { statement: `What we do: ${title}.` });
  const seo = {
    title: `${title} contractor`,
    description: `${title}, described.`,
    noindex,
  };
  return { path, seo, sections: [sections[0], statement] };
}

const photo = "/images/home/home-ev-truck-charging-depot.avif";

/** With one item per list the optional fields stay empty. */
function sample(field: Field, words: string, items: number): unknown {
  if (field.optional && items === 1) return emptyValue(field);
  switch (field.kind) {
    case "photo":
      return { src: photo, alt: words, side: "left" };
    case "link":
      return { label: words, href: "/contact" };
    case "video":
      return "https://youtu.be/dQw4w9WgXcQ";
    case "choice":
      return emptyValue(field);
    case "picks":
      return field.from === "questions"
        ? [faqTopics[0].faqs[0].id]
        : ["energy-infrastructure"];
    case "list":
      return Array(items).fill(samples(field.item, words, items));
    case "blocks":
      return Object.entries(field.of).map(([type, { fields }]) => ({
        id: newId(),
        type,
        props: samples(fields, words, items),
      }));
    default:
      return words;
  }
}

function samples(fields: Fields, words: string, items: number) {
  return Object.fromEntries(
    Object.entries(fields).map(([name, field]) => [
      name,
      sample(field, words, items),
    ]),
  );
}

/** Every section there is, and the columns in every layout. */
function everySection(path: string, items: number): PageRecord {
  const place = (type: string, more = {}) => {
    const { fields } = sectionDefs[type as Section["type"]];
    const props = { ...samples(fields, `sample ${type}`, items), ...more };
    return { id: newId(), type, props } as Section;
  };
  const layouts = Object.keys(sectionDefs.columns.fields.layout.options);
  return {
    ...page(path, "Check"),
    sections: [
      ...Object.keys(sectionDefs).map((type) => place(type)),
      ...layouts.map((layout) => place("columns", { layout, tone: "dark" })),
    ],
  };
}

/** The one page whose texts are typed the way people and attackers type. */
function typedPage(): PageRecord {
  const columns = newSection("columns");
  const button = { label: "Go", href: "javascript:alert(2)" };
  Object.assign(columns.props, {
    column1: [
      {
        id: newId(),
        type: "text",
        props: {
          body: "## Big\none\ntwo **b** [ok](/about) [bad](javascript:alert(1)) <img src=x onerror=alert(1)> ![p](/x.png)\n- first\n- second",
        },
      },
      { id: newId(), type: "button", props: { link: button, style: "solid" } },
    ],
  });
  const intro = newSection("intro");
  Object.assign(intro.props, {
    ...samples(sectionDefs.intro.fields, "sample", 1),
    body: "Para one.\n\n\nPara two.",
    link: { label: "Call us", href: "(818) 555-0100" },
  });
  const questions = newSection("questions");
  Object.assign(questions.props, {
    heading: "Questions",
    own: [{ question: "Why?", answer: "Answer one.\nAnswer two." }],
  });
  const record = page("/check/text", "Text");
  intro.anchor = "about-us";
  return { ...record, sections: [record.sections[0], columns, intro, questions] };
}

async function publish(record: PageRecord): Promise<string> {
  const id = await createDoc({ record, by: "Test Editor" });
  await publishDoc({ id, rev: 1, by: "Test Editor" });
  return id;
}

before(async () => {
  site = await startTestSite({
    async seed() {
      const id = await publish(page("/areas/irvine", "Irvine"));
      const record = page("/areas/irvine-ca", "Irvine");
      await saveDraft({ id, rev: 1, record, by: "Test Editor" });
      await publishDoc({ id, rev: 2, by: "Test Editor" });
      await publish(page("/areas/quiet", "Quiet", true));
      await publish(
        page("/services/energy-infrastructure/ev-charging", "EV charging"),
      );
      ids["/check/full"] = await publish(everySection("/check/full", 3));
      await publish(everySection("/check/one", 1));
      await publish(typedPage());
      for (const path of ["/areas/temp", "/areas/temp2"])
        ids[path] = await publish(page(path, "Temp"));
      const edited = page("/areas/edited", "Edited");
      ids["/areas/edited"] = await publish(edited);
      await saveDraft({
        id: ids["/areas/edited"],
        rev: 1,
        record: page("/areas/edited", "DRAFT WORDS"),
        by: "Test Editor",
      });
      ids["/services/energy-infrastructure/empty"] = await createDoc({
        record: startPage({
          start: "service",
          title: "Empty",
          path: "/services/energy-infrastructure/empty",
          division: "energy-infrastructure",
        }),
        by: "Test Editor",
      });
      const linking = page("/areas/links", "Links");
      linking.sections.push(newSection("contact"));
      Object.assign(linking.sections[2].props, {
        link: { label: "Go", href: "/areas/temp#top" },
      });
      ids["/areas/links"] = await publish(linking);
      const secret = page("/areas/secret", "Secret");
      await createDoc({ record: secret, by: "Test Editor" });
    },
  });
});
after(() => site?.stop());

test("a published page opens, with its own details for Google and for sharing", async () => {
  const { status, html } = await site.get("/areas/irvine-ca");
  assert.equal(status, 200);
  assert.equal(html.match(/<h1/g)?.length, 1);
  for (const part of [
    /<title>Irvine contractor · Araz Construction Group</,
    /<h1[^>]*>Irvine</,
    /name="description" content="Irvine, described\."/,
    /rel="canonical" href="[^"]+\/areas\/irvine-ca"/,
    /og:title" content="Irvine contractor/,
    /og:image" content="[^"]+\/og\/areas\/irvine-ca"/,
    /og:site_name/,
    /og:locale/,
    /twitter:image/,
    /"@type":"BreadcrumbList"/,
    /name="page-version" content="\d{13}"/,
    /What we do: Irvine\./,
  ])
    assert.match(html, part);
});

test("a service page names its division and the service", async () => {
  const path = "/services/energy-infrastructure/ev-charging";
  const { status, html } = await site.get(path);
  assert.equal(status, 200);
  assert.match(html, /"@type":"Service","@id":"[^"]+ev-charging#service"/);
  const trail = [...html.matchAll(/"position":\d,"name":"([^"]+)"/g)];
  assert.deepEqual(
    trail.map(([, name]) => name),
    ["Home", "Services", "Energy Infrastructure", "EV charging"],
  );
});

test("a renamed page forwards for good", async () => {
  const { status, location } = await site.get("/areas/irvine");
  assert.equal(status, 308);
  assert.match(location!, /\/areas\/irvine-ca$/);
});

test("everything else is a 404", async () => {
  for (const path of [
    "/nope",
    "/areas/secret",
    "/areas/irvine-ca/x",
    "/wp-login.php",
    "/About",
    "/a_b",
    "/og/nope",
    "/og/areas/secret",
  ])
    assert.equal((await site.get(path)).status, 404, path);
});

test("a 404 arrives with its text, and without the site frame", async () => {
  for (const path of ["/nope", "/wp-login.php", "/services/nope", "/projects/nope"]) {
    const { status, html } = await site.get(path);
    assert.equal(status, 404, path);
    assert.match(html, /<h1[^>]*>There/, path);
    assert.match(html, /<title>Page not found/, path);
    assert.match(html, /name="robots" content="noindex/, path);
    assert.match(html, /<div data-bare/, path);
    const sheets = [...html.matchAll(/href="([^"]+\.css[^"]*)"/g)];
    const css = await Promise.all(sheets.map(([, href]) => site.get(href)));
    assert.match(css.map((sheet) => sheet.html).join(), /:has\(\[data-bare\]\)/);
  }
});

test("the site's own routes still win", async () => {
  const division = "/services/energy-infrastructure";
  for (const path of [
    "/",
    "/about",
    division,
    "/sitemap.xml",
    "/robots.txt",
    "/icon.svg",
    "/apple-icon",
    "/manifest.webmanifest",
  ])
    assert.equal((await site.get(path)).status, 200, path);
  const { html } = await site.get(division);
  const card = new URL(html.match(/og:image" content="([^"]+)"/)![1]);
  assert.equal((await site.get(card.pathname + card.search)).status, 200);
  // Reset links hold capitals, which the 404 rule must leave alone.
  const reset = await site.get("/api/auth/reset-password/AbC123xYz");
  assert.notEqual(reset.status, 404);
});

test("sitemaps list new pages, never hidden ones or drafts", async () => {
  for (const path of ["/sitemap.xml", "/sitemap", "/llms.txt"]) {
    const { html } = await site.get(path);
    assert.match(html, /areas\/irvine-ca/, path);
    assert.match(html, /energy-infrastructure\/ev-charging/, path);
    assert.doesNotMatch(html, /quiet|secret/i, path);
  }
});

test("a hidden page opens but tells Google to stay away", async () => {
  const { status, html } = await site.get("/areas/quiet");
  assert.equal(status, 200);
  assert.match(html, /name="robots" content="noindex/);
});

test("the share card is an image", async () => {
  const { status, headers } = await site.get("/og/areas/irvine-ca");
  assert.equal(status, 200);
  assert.equal(headers.get("content-type"), "image/png");
});

test("every section draws, whatever the list lengths", async () => {
  for (const path of ["/check/full", "/check/one"]) {
    const { status, html } = await site.get(path);
    assert.equal(status, 200, path);
    assert.equal(html.match(/<h1/g)?.length, 1);
    for (const type of Object.keys(sectionDefs))
      assert.match(html, new RegExp(`sample ${type}`), `${path} ${type}`);
    assert.doesNotMatch(html, /<h[2-6][^>]*>\s*<\/h/, "no empty headings");
    // Every photo keeps the side he chose, whichever section shows it.
    const photos = html.match(/<img[^>]+alt="sample [^>]+>/g)!;
    assert.ok(photos.length > 10);
    for (const img of photos) assert.match(img, /object-position:left/);
  }
});

test("typed text allows only what it should", async () => {
  const { html } = await site.get("/check/text");
  assert.match(html, /<h3[^>]*>Big<\/h3>/);
  assert.match(
    html,
    /<p[^>]*>one<\/p>\s*<p[^>]*>two <strong[^>]*>b<\/strong>/,
  );
  assert.match(html, /href="\/about"/);
  assert.match(html, /<li>\s*<p>first<\/p>\s*<\/li>/);
  assert.doesNotMatch(html, /javascript:|<img[^>]+(onerror|x\.png)/i);
});

test("a new line starts a new paragraph in every text", async () => {
  const { html } = await site.get("/check/text");
  assert.match(html, /<p[^>]*>Para one\.<\/p><p[^>]*>Para two\.<\/p>/);
  assert.match(html, /whitespace-pre-line[^]*Answer one\.\n\nAnswer two\./);
});

test("a phone number works as a link and an anchor can be linked to", async () => {
  const { html } = await site.get("/check/text");
  assert.match(html, /href="tel:\+18185550100"/);
  assert.match(html, /<div[^>]* id="about-us"|<div id="about-us"/);
});

test("videos load nothing until someone presses play", async () => {
  const { html } = await site.get("/check/full");
  assert.doesNotMatch(
    html.replace(/<script[^]*?<\/script>/g, ""),
    /<iframe|(src|href)="[^"]*(youtube|vimeo|ytimg)/i,
  );
  assert.match(html, /aria-label="Play /);
});

/** Visitors never wait for a change, so it shows a visit or two later. */
async function eventually(
  path: string,
  test: (page: Awaited<ReturnType<TestSite["get"]>>) => boolean,
) {
  for (let i = 0; i < 5; i++) {
    if (test(await site.get(path))) return;
    await new Promise((again) => setTimeout(again, 300));
  }
  assert.fail(`${path} didn't change`);
}

/** The controls that neither a screen reader nor his browser extension could
 * tell what they are for. */
function unnamedControls(html: string): string[] {
  const named = (tag: string) => /\saria-label(ledby)?="[^"]+"/.test(tag);
  const labels = new Set(
    Array.from(html.matchAll(/<label[^>]*\sfor="([^"]+)"/g), ([, id]) => id),
  );
  const outside = html.replace(/<label[\s>][\s\S]*?<\/label>/g, "");
  const fields = Array.from(
    outside.matchAll(/<(?:input|select|textarea)\b[^>]*>/g),
    ([tag]) => tag,
  ).filter(
    (tag) =>
      !/\stype="hidden"|\saria-hidden="true"/.test(tag) &&
      !named(tag) &&
      !labels.has(/\sid="([^"]+)"/.exec(tag)?.[1] ?? ""),
  );
  const others = Array.from(
    html.matchAll(/(<(button|a)\b[^>]*>)([\s\S]*?)<\/\2>/g),
  ).filter(([, tag, , inner]) => !named(tag) && !inner.replace(/<[^>]*>/g, "").trim());
  return [...fields, ...others.map(([, tag]) => tag)];
}

/** Two buttons or fields with one name leave him, a screen reader and his
 * browser extension guessing. Repeated ids send a label to the wrong field. */
function repeated(html: string): string[] {
  const text = (part: string) =>
    part.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
  const attribute = (tag: string, name: string) =>
    new RegExp(`\\s${name}="([^"]+)"`).exec(tag)?.[1] ?? "";
  const labels = new Map(
    Array.from(
      html.matchAll(/(<label[^>]*\sfor="([^"]+)"[^>]*>)([\s\S]*?)<\/label>/g),
      ([, , id, inner]) => [id, text(inner)],
    ),
  );
  const buttons = Array.from(
    html.matchAll(/(<button\b[^>]*>)([\s\S]*?)<\/button>/g),
  )
    .filter(([, tag]) => !labels.has(attribute(tag, "id")))
    .map(([, tag, inner]) => attribute(tag, "aria-label") || text(inner));
  const ids = Array.from(html.matchAll(/\sid="([^"]+)"/g), ([, id]) => id);
  return [[...labels.values(), ...buttons], ids].flatMap((list) =>
    list.filter((item, i) => list.indexOf(item) !== i),
  );
}

const visitors = ["nobody", "forged"] as const;

test("signed-out visitors reach none of the page tools", async () => {
  const id = ids["/areas/temp"];
  for (const path of ["/admin/pages", "/admin/pages/new", "/admin/guide"])
    for (const as of visitors)
      assert.equal((await site.get(path, as)).status, 307, `${path} ${as}`);

  const before = await listDocs({ view: "all" });
  for (const [name, ...args] of [
    ["createPage", { start: "blank", title: "x", path: "/x" }],
    ["pagesLinkingTo", id],
    ["unpublishPage", id, null],
    ["deletePage", id, null],
    ["restorePage", id],
  ] as [string, ...unknown[]][])
    for (const as of visitors)
      assert.equal(
        await site.actSignedOut(as, name, "/admin/pages", ...args),
        "/admin/login;push",
        `${name} ${as}`,
      );
  assert.deepEqual(await listDocs({ view: "all" }), before);
});

test("creates each kind of page, and refuses what can't work", async () => {
  const create = (input: object) =>
    site.act("createPage", "/admin/pages/new", input);
  const [source] = await listDocs({ view: "live", q: "/areas/quiet" });
  const blank = { start: "blank", title: "Blank", path: "/made/blank" };
  const service = {
    start: "service",
    title: "Solar canopies",
    path: "/services/energy-infrastructure/solar-canopies",
    division: "energy-infrastructure",
  };
  const city = { start: "city", title: "Tustin", path: "/areas/tustin" };
  const copy = {
    start: "copy",
    title: "Quiet (copy)",
    path: "/areas/quiet-copy",
    copyFrom: source.id,
  };
  for (const input of [blank, service, city, copy]) {
    const { id } = await create(input);
    const doc = (await getDoc(id))!;
    const record = readRecord(doc.draft);
    assert.equal(doc.published, null, input.start);
    assert.equal(record.path, input.path);
    assert.equal(pageTitle(record), input.title);
    assert.equal(record.seo.description, "", "each page needs its own");
    assert.ok(parseDraft(record), "the editor can save it again");
    if (input === copy) assert.match(JSON.stringify(record), /What we do: Quiet/);
  }
  for (const [input, field] of [
    [{ ...blank, path: "/about" }, "path"],
    [{ ...blank, path: "/areas/quiet" }, "path"],
    [{ ...blank, title: " " }, "title"],
    [{ ...service, division: undefined }, "division"],
    [{ ...copy, copyFrom: undefined }, "copyFrom"],
  ] as const) {
    const answer = await create(input);
    assert.equal(answer.field, field);
    assert.ok(answer.problem);
  }
});

test("the list shows pages by tab and by search", async () => {
  const shows = async (query: string, id: string) =>
    (await site.get(`/admin/pages${query}`, "editor")).html.includes(id);
  const id = ids["/areas/temp"];
  assert.ok(await shows("", id));
  assert.ok(await shows("?view=live&q=TEMP", id));
  assert.ok(!(await shows("?view=drafts", id)));
  assert.ok(!(await shows("?q=nothing-like-it", id)));
  assert.ok(await shows("?view=made-up&view=2", id), "a bad link still works");
});

test("going offline forwards visitors when asked, and only to a live page", async () => {
  const id = ids["/areas/temp"];
  const offline = (to: string | null) =>
    site.act("unpublishPage", "/admin/pages", id, to);
  assert.deepEqual(await site.act("pagesLinkingTo", "/admin/pages", id), [
    { path: "/areas/links", title: "Links" },
  ]);
  for (const target of ["/nowhere", "/areas/temp", "https://example.com/"])
    assert.ok((await offline(target)).problem, target);
  assert.equal((await site.get("/areas/temp")).status, 200);

  assert.deepEqual(await offline("/services"), { path: "/areas/temp" });
  await eventually(
    "/areas/temp",
    ({ status, location }) => status === 308 && /\/services$/.test(location!),
  );
  await eventually("/sitemap.xml", ({ html }) => !html.includes("/areas/temp<"));
});

test("a deleted page is gone from the site and can come back as a draft", async () => {
  const id = ids["/areas/temp2"];
  const answer = await site.act("deletePage", "/admin/pages", id, null);
  assert.deepEqual(answer, { path: "/areas/temp2" });
  await eventually("/areas/temp2", ({ status }) => status === 404);
  await site.act("restorePage", "/admin/pages", id);
  assert.equal((await getDoc(id))!.deletedAt, null);
  assert.equal((await site.get("/areas/temp2")).status, 404);
});

test("the preview shows the draft to admins only, and Google never", async () => {
  const id = ids["/areas/edited"];
  const published = await site.get("/areas/edited");
  assert.match(published.html, /What we do: Edited/);
  assert.ok(!published.html.includes("DRAFT WORDS"), "the draft is public");
  assert.ok(!published.html.includes("data-section"), "only the editor's");
  for (const as of visitors)
    assert.equal((await site.get(`/preview/${id}`, as)).status, 307, as);

  const { status, html, headers } = await site.get(`/preview/${id}`, "editor");
  assert.equal(status, 200);
  assert.match(html, /What we do: DRAFT WORDS/);
  assert.match(html, /data-section="[a-z0-9]+"/);
  assert.match(html, /<header/, "inside the real site frame");
  assert.equal(headers.get("x-frame-options"), "SAMEORIGIN");
  assert.match(headers.get("x-robots-tag")!, /noindex/);
  for (const bad of ["not-an-id", randomUUID()])
    assert.equal((await site.get(`/preview/${bad}`, "editor")).status, 404, bad);
});

test("an empty page previews with labelled gaps", async () => {
  const id = ids["/services/energy-infrastructure/empty"];
  const { status, html } = await site.get(`/preview/${id}`, "editor");
  assert.equal(status, 200);
  assert.match(html, /\[Heading\]/);
});

test("every control has a name", async () => {
  for (const path of [
    "/admin/pages",
    "/admin/pages/new",
    "/admin/photos",
    "/admin/guide",
  ]) {
    const { status, html } = await site.get(path, "editor");
    assert.equal(status, 200, path);
    assert.deepEqual(unnamedControls(html), [], path);
  }
});

test("the guide is in the menu and shows its steps with the button words", async () => {
  const { html } = await site.get("/admin/guide", "editor");
  const text = html.replace(/<script[\s\S]*?<\/script>/g, "");
  assert.match(text, /<a[^>]*href="\/admin\/guide"/);
  assert.match(text, /<ol[^>]*>[\s\S]*?<strong[^>]*>New page<\/strong>/);
  assert.match(text, /<strong[^>]*>Publish<\/strong>/);
  assert.doesNotMatch(text, /\*\*/);
});

const save = (id: string, rev: number, record: unknown) =>
  site.act("savePage", `/admin/edit/${id}`, id, rev, record);

test("saving refuses old windows, junk and signed-out people", async () => {
  const record = page("/made/saving", "Saving");
  const id = await createDoc({ record, by: "Someone Else" });
  assert.deepEqual(await save(id, 1, record), { ok: true, rev: 2 });
  assert.deepEqual(await save(id, 1, record), {
    ok: false,
    reason: "changed",
    rev: 2,
    by: "Test Editor",
  });
  for (const junk of [{ sections: [] }, null, "x"])
    assert.deepEqual(await save(id, 2, junk), { ok: false, reason: "invalid" });
  for (const as of visitors)
    assert.equal(
      await site.actSignedOut(as, "savePage", `/admin/edit/${id}`, id, 2, record),
      "/admin/login;push",
      as,
    );
  assert.equal((await getDoc(id))!.draftRev, 2);

  await site.act("deletePage", "/admin/pages", id, null);
  assert.deepEqual(await save(id, 2, record), { ok: false, reason: "deleted" });
});

test("the editor opens for admins only", async () => {
  const id = ids["/areas/edited"];
  const { html } = await site.get(`/admin/edit/${id}`, "editor");
  assert.match(html, /DRAFT WORDS/);
  assert.equal(html.match(/<h1/g)?.length, 1);
  for (const as of visitors) {
    const { status, html } = await site.get(`/admin/edit/${id}`, as);
    assert.ok(!html.includes("DRAFT WORDS"), as);
    // The skeleton is on its way before the sign-in is checked.
    assert.ok(status === 307 || /url=\/admin\/login/.test(html), as);
  }
  for (const bad of ["not-an-id", randomUUID()])
    assert.doesNotMatch(
      (await site.get(`/admin/edit/${bad}`, "editor")).html,
      /Add section/,
      bad,
    );
});

test("saving never changes the live page", async () => {
  const id = ids["/areas/links"];
  const { draft, draftRev } = (await getDoc(id))!;
  const record = readRecord(draft);
  record.seo.title = "NOT YET PUBLIC";
  Object.assign(record.sections[0].props, { title: "NOT YET PUBLIC" });
  assert.equal((await save(id, draftRev, record)).ok, true);
  for (const path of ["/areas/links", "/sitemap", "/sitemap.xml", "/llms.txt"])
    for (const visit of ["first", "second"]) {
      const { html } = await site.get(path);
      assert.match(html, /areas\/links/, path);
      assert.ok(!html.includes("NOT YET PUBLIC"), `${path}, ${visit} visit`);
    }
});

test("every form opens, and every control in it has its own name", async () => {
  const id = ids["/check/full"];
  const { sections } = readRecord((await getDoc(id))!.draft);
  for (const open of ["page", ...sections.map(({ id }) => id)]) {
    const path = `/admin/edit/${id}?section=${open}`;
    const { status, html } = await site.get(path, "editor");
    assert.equal(status, 200);
    assert.ok(html.includes(`id="field-${open}-`), `${open} shows its fields`);
    assert.deepEqual(unnamedControls(html), [], open);
    assert.deepEqual(repeated(html), [], open);
    const words = ["Page settings", "Preview", "Desktop", "Phone"];
    if (open !== "page") words.push("Add section");
    for (const word of words) assert.ok(html.includes(word), word);
  }
});

const draftOf = async (id: string) => readRecord((await getDoc(id))!.draft);
/** Presses Publish. Without a revision, on the draft as it is now. */
const goLive = async (id: string, rev?: number) =>
  site.act(
    "publishPage",
    `/admin/edit/${id}`,
    id,
    rev ?? (await getDoc(id))!.draftRev,
  );
/** Saves a changed draft the way the editor does. */
async function edit(id: string, change: (record: PageRecord) => PageRecord) {
  const { draftRev } = (await getDoc(id))!;
  const answer = await save(id, draftRev, change(await draftOf(id)));
  assert.equal(answer.ok, true);
}
let tustin: string;

test("an unfinished page is refused with a list, and stays private", async () => {
  const path = "/services/energy-infrastructure/empty";
  const answer = await goLive(ids[path]);
  assert.equal(answer.reason, "problems");
  assert.ok(answer.problems.length > 1);
  for (const { field, message } of answer.problems) assert.ok(field && message);
  assert.equal((await getDoc(ids[path]))!.published, null);
  assert.equal((await site.get(path)).status, 404);
});

test("a new page goes live, also when its address was visited before", async () => {
  assert.equal((await site.get("/areas/tustin")).status, 404);
  const record = page("/areas/tustin", "FIRST WORDS");
  record.sections.push(newSection("contact"));
  Object.assign(record.sections[2].props, {
    link: { label: "Go", href: "/areas/soon" },
  });
  tustin = await createDoc({ record, by: "Someone Else" });

  const { ok, path, previous, mark, notes } = await goLive(tustin);
  assert.deepEqual([ok, path, previous], [true, "/areas/tustin", null]);
  assert.match(notes[0].message, /\/areas\/soon isn't live/);
  await eventually(
    "/areas/tustin",
    ({ status, html }) => status === 200 && html.includes(mark),
  );
  await eventually("/sitemap.xml", ({ html }) => /areas\/tustin</.test(html));
  assert.equal((await listVersions(tustin))[0].by, "Test Editor");
});

test("a rename forwards the old address, and renaming back leaves no loop", async () => {
  const rename = async (path: string) => {
    await edit(tustin, (record) => ({ ...record, path }));
    return goLive(tustin);
  };
  const forwards = (from: string, to: string) =>
    eventually(
      from,
      ({ status, location }) => status === 308 && location!.endsWith(to),
    );
  const opens = (path: string) =>
    eventually(path, ({ status }) => status === 200);

  assert.equal((await rename("/areas/tustin-ca")).previous, "/areas/tustin");
  await opens("/areas/tustin-ca");
  await forwards("/areas/tustin", "/areas/tustin-ca");
  assert.equal((await rename("/areas/tustin")).previous, "/areas/tustin-ca");
  await opens("/areas/tustin");
  await forwards("/areas/tustin-ca", "/areas/tustin");
});

test("a taken address is explained", async () => {
  const record = page("/areas/quiet", "Clash");
  const answer = await goLive(await createDoc({ record, by: "Test Editor" }));
  assert.deepEqual(
    answer.problems.map(({ field }: { field: string }) => field),
    ["path"],
  );
});

test("an old window can't publish", async () => {
  const before = await getDoc(tustin);
  assert.deepEqual(await goLive(tustin, 1), { ok: false, reason: "changed" });
  assert.deepEqual(await getDoc(tustin), before);
});

test("the page he just published survives a database failure", async () => {
  await edit(tustin, (record) => ({
    ...record,
    seo: { ...record.seo, description: "Published just before." },
  }));
  assert.equal((await goLive(tustin)).ok, true);
  site.dropDatabase();
  try {
    for (let visit = 0; visit < 4; visit++)
      assert.equal((await site.get("/areas/tustin")).status, 200);
    // Rebuilt without the new version, so it may only stay for a moment.
    await eventually("/areas/tustin", ({ headers }) =>
      /s-maxage=30\b/.test(headers.get("cache-control")!),
    );
  } finally {
    site.restoreDatabase();
  }
});

test("publishing one page rebuilds the others byte for byte", async () => {
  // Vercel counts a rebuilt page only when it differs from the saved one.
  const fresh = async () => {
    for (let i = 0; i < 20; i++) {
      const { headers, html } = await site.get("/areas/quiet");
      if (headers.get("x-nextjs-cache") === "HIT") return html;
      await new Promise((again) => setTimeout(again, 100));
    }
    assert.fail("no fresh copy");
  };
  const before = await fresh();
  assert.equal((await goLive(tustin)).ok, true);
  const { headers } = await site.get("/areas/quiet");
  assert.equal(headers.get("x-nextjs-cache"), "STALE", "it gets rebuilt");
  assert.ok((await fresh()) === before, "the rebuilt page differs");
});

test("discard and history bring the right words back, as drafts", async () => {
  const say = (words: string) =>
    edit(tustin, (record) => {
      Object.assign(record.sections[1].props, { statement: words });
      return record;
    });
  const preview = async (query = "") =>
    (await site.get(`/preview/${tustin}${query}`, "editor")).html;
  const swap = async (name: string, ...args: unknown[]) => {
    const { draftRev } = (await getDoc(tustin))!;
    const url = `/admin/edit/${tustin}`;
    return site.act(name, url, tustin, ...args, draftRev);
  };
  await say("LIVE WORDS");
  await goLive(tustin);
  await say("NEW WORDS");
  assert.match(await preview(), /NEW WORDS/);

  assert.equal((await swap("discardChanges")).ok, true);
  const { draft, published } = (await getDoc(tustin))!;
  assert.deepEqual(draft, published, "nothing is left to publish");
  assert.match(await preview(), /LIVE WORDS/);

  const versions = await listVersions(tustin);
  const first = versions.at(-1)!.id;
  assert.match(await preview(`?version=${first}`), /FIRST WORDS/);
  assert.match(await preview(), /LIVE WORDS/, "looking changes nothing");
  for (const bad of ["1", randomUUID()])
    assert.equal(
      (await site.get(`/preview/${tustin}?version=${bad}`, "editor")).status,
      404,
      bad,
    );

  assert.equal((await swap("bringBack", first)).ok, true);
  assert.match(await preview(), /FIRST WORDS/);
  await eventually("/areas/tustin", ({ html }) => /LIVE WORDS/.test(html));
  // This version was published under another address, which stays history.
  assert.equal((await swap("bringBack", versions.at(-2)!.id)).ok, true);
  assert.equal((await draftOf(tustin)).path, "/areas/tustin");

  const url = `/admin/edit/${tustin}`;
  for (const [name, ...args] of [["discardChanges"], ["bringBack", first]]) {
    const answer = await site.act(name, url, tustin, ...args, 1);
    assert.equal(answer.reason, "changed", `${name} from an old window`);
  }
  const foreign = await swap("bringBack", randomUUID());
  assert.deepEqual(foreign, { ok: false, reason: "invalid" });
});

test("signed-out people can't publish", async () => {
  const before = await getDoc(tustin);
  const [{ id: version }] = await listVersions(tustin);
  for (const [name, ...args] of [
    ["publishPage", before!.draftRev],
    ["discardChanges", before!.draftRev],
    ["bringBack", version, before!.draftRev],
  ] as [string, ...unknown[]][])
    for (const as of visitors)
      assert.equal(
        await site.actSignedOut(as, name, `/admin/edit/${tustin}`, tustin, ...args),
        "/admin/login;push",
        `${name} ${as}`,
      );
  assert.deepEqual(await getDoc(tustin), before);
  for (const as of visitors) {
    const old = await site.get(`/preview/${tustin}?version=${version}`, as);
    assert.equal(old.status, 307, as);
  }
});

test("Publish and History are on the page", async () => {
  const open = async (id: string, query = "") =>
    (await site.get(`/admin/edit/${id}${query}`, "editor")).html;
  for (const words of ["Publish", "History", "Discard changes"])
    assert.ok((await open(tustin)).includes(words), words);
  const draft = await open(ids["/services/energy-infrastructure/empty"]);
  assert.ok(!draft.includes("Discard changes"), "nothing live to go back to");

  const history = await open(tustin, "?section=history");
  const count = (await listVersions(tustin)).length;
  assert.equal(history.match(/Bring back as draft/g)?.length, count);
  assert.match(history.replaceAll("<!-- -->", ""), /by Test Editor/);
  assert.deepEqual(unnamedControls(history), []);
  assert.deepEqual(repeated(history), []);
});

/** Sends a file the way the Photos page does. */
async function upload(name: string, as: Visitor = "editor", bytes?: Buffer) {
  const body = new FormData();
  const file =
    bytes ??
    (await sharp("public/images/services/service-single-family-house.avif")
      .resize(900)
      .png()
      .toBuffer());
  body.append("file", new Blob([new Uint8Array(file)]), name);
  return site.request("/admin/photos/upload", as, { method: "POST", body });
}

test("photos upload, serve and stay put while a page uses them", async () => {
  const { photo } = await (await upload("Crane at dusk.jpg")).json();
  assert.match(photo.src, /^\/media\/crane-at-dusk-[0-9a-f]{8}\.avif$/);
  assert.equal(photo.width, 900);

  const served = await site.get(photo.src);
  assert.equal(served.status, 200);
  assert.equal(served.headers.get("content-type"), "image/avif");
  assert.match(served.headers.get("cache-control")!, /immutable/);
  const resized = `/_next/image?url=${encodeURIComponent(photo.src)}&w=640&q=75`;
  assert.equal((await site.get(resized)).status, 200);
  for (const file of ["x.png", "none-00000000.avif", "..%2f.env.local"])
    assert.equal((await site.get(`/media/${file}`)).status, 404, file);

  const describe = (alt: string) =>
    site.act("describePhotoAction", "/admin/photos", photo.file, alt);
  await describe(" A crane\0 at dusk ");
  const library = await site.get("/admin/photos", "editor");
  assert.match(library.html, /A crane at dusk/);
  assert.match(library.html, /service-single-family-house/, "site photos too");

  const remove = () =>
    site.act("deletePhotoAction", "/admin/photos", photo.file);
  const record = page("/areas/with-photo", "With photo");
  const band = newSection("photoBand");
  Object.assign(band.props, { photo: { src: photo.src, alt: "Crane" } });
  record.sections.push(band);
  await createDoc({ record, by: "Test Editor" });
  assert.equal(await remove(), false);
  assert.equal((await site.get(photo.src)).status, 200);
  assert.match((await site.get("/admin/photos", "editor")).html, /With photo/);

  const unused = (await (await upload("Unused.png")).json()).photo;
  assert.equal(
    await site.act("deletePhotoAction", "/admin/photos", unused.file),
    true,
  );
  assert.equal((await site.get(unused.src)).status, 404);
});

test("a file that is no photo is refused with the reason", async () => {
  const heic = Buffer.from("\0\0\0\x18ftypheic\0\0\0\0");
  const answer = await (await upload("IMG_1.HEIC", "editor", heic)).json();
  assert.deepEqual(answer, { refused: "heic" });
});

test("only a signed-in admin reaches the photos", async () => {
  for (const as of visitors) {
    const sent = await upload("x.png", as);
    assert.match(sent.headers.get("location") ?? "", /\/admin\/login$/, as);
    const { status, location } = await site.get("/admin/photos", as);
    assert.equal(status, 307, as);
    assert.match(location!, /\/admin\/login$/);
  }
  for (const name of ["describePhotoAction", "deletePhotoAction"])
    assert.equal(
      await site.actSignedOut("forged", name, "/admin/photos", "a", "x"),
      "/admin/login;push",
      name,
    );
});

test("pages stay up while the database is away", async () => {
  site.dropDatabase();
  try {
    assert.equal((await site.get("/areas/irvine-ca")).status, 200);
    assert.equal((await site.get("/another-probe")).status, 404);
  } finally {
    site.restoreDatabase();
  }
});
