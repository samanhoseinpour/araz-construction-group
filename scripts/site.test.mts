import assert from "node:assert/strict";
import { after, before, test } from "node:test";

import { newSection, startPage } from "../content/page-starters";
import type { PageRecord } from "../lib/cms/record";
import { createDoc, publishDoc, saveDraft } from "../lib/db/content";
import { startTestSite, type TestSite } from "./test-site";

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

test("pages stay up while the database is away", async () => {
  site.dropDatabase();
  try {
    assert.equal((await site.get("/areas/irvine-ca")).status, 200);
    assert.equal((await site.get("/another-probe")).status, 404);
  } finally {
    site.restoreDatabase();
  }
});
