import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { test } from "node:test";

import {
  addressProblem,
  suggestAddress,
  tidyAddress,
} from "./address";

const at = { taken: ["/areas/irvine"], divisions: ["energy-infrastructure"] };

test("accepts lowercase addresses up to three levels", () => {
  for (const ok of [
    "/financing",
    "/areas",
    "/areas/los-angeles",
    "/services/energy-infrastructure/ev-charging",
    "/about/history",
  ])
    assert.equal(addressProblem(ok, at), null, ok);
});

test("refuses shapes and the site's own addresses", () => {
  const shapes = ["", "/", "about", "/About", "/a_b", "/a--b", "/a/"];
  const more = ["/a/b/c/d", "/a b", "/x.php", `/${"a".repeat(120)}`];
  const pages = ["/about", "/contact", "/services/new-one"];
  const areas = ["/admin/x", "/api/x", "/projects/x", "/news/x", "/media/x"];
  const tools = ["/og/x", "/preview/x", "/not-here", "/index", "/404"];
  const divisions = ["/services/energy-infrastructure", "/services/nope/x"];
  for (const bad of [shapes, more, pages, areas, tools, divisions].flat())
    assert.ok(addressProblem(bad, at), bad);
  assert.match(addressProblem("/areas/irvine", at)!, /already/);
});

test("every route folder in app/ is reserved", () => {
  const folders = ["app", "app/(site)"]
    .flatMap((dir) => readdirSync(dir, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory() && /^[a-z0-9-]+$/.test(entry.name))
    .map((entry) => entry.name);
  assert.ok(folders.includes("contact"));
  for (const name of folders) assert.ok(addressProblem(`/${name}`, at), name);
});

test("suggests a free address", () => {
  const service = { ...at, division: "energy-infrastructure" };
  assert.equal(
    suggestAddress("Los Ángeles & Orange County!", "city", at),
    "/areas/los-angeles-orange-county",
  );
  assert.equal(
    suggestAddress("EV Charging", "service", service),
    "/services/energy-infrastructure/ev-charging",
  );
  assert.equal(suggestAddress("Irvine", "city", at), "/areas/irvine-2");
  assert.equal(suggestAddress("About", "blank", at), "/about-2");
  assert.equal(suggestAddress("日本", "blank", at), "/page");
});

test("a very long title still gives a usable address", () => {
  const title = "Preconstruction and program management ".repeat(5);
  const service = { ...at, division: "energy-infrastructure" };
  const path = suggestAddress(title, "service", service);
  assert.equal(addressProblem(path, service), null, path);
});

test("tidies an address the way people type it", () => {
  for (const [typed, tidy] of [
    ["Areas / Irvine CA", "/areas/irvine-ca"],
    ["/areas//Señal Hill/", "/areas/senal-hill"],
    ["/areas/irvine-ca", "/areas/irvine-ca"],
    [" ", "/"],
  ])
    assert.equal(tidyAddress(typed), tidy);
});
