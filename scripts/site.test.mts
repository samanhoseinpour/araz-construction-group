import assert from "node:assert/strict";
import { after, before, test } from "node:test";

import sharp from "sharp";

import { faqTopics } from "../content/faq";
import { newSection, startPage } from "../content/page-starters";
import { newId } from "../lib/cms/edit";
import { emptyValue, type Field, type Fields } from "../lib/cms/fields";
import type { PageRecord } from "../lib/cms/record";
import { type Section, sectionDefs } from "../lib/cms/sections";
import { createDoc, publishDoc, saveDraft } from "../lib/db/content";
import { startTestSite, type TestSite, type Visitor } from "./test-site";

let site: TestSite;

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
      await publish(everySection("/check/full", 3));
      await publish(everySection("/check/one", 1));
      await publish(typedPage());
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
  for (const as of ["nobody", "forged"] as const) {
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
