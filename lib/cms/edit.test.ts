import assert from "node:assert/strict";
import { test } from "node:test";

import {
  duplicateItem,
  moveItem,
  newId,
  numbered,
  removeItem,
} from "./edit";

const list = (...ids: string[]) => ids.map((id) => ({ id }));
const ids = (items: { id: string }[]) => items.map(({ id }) => id);

test("the heading stays first", () => {
  const items = list("h", "a", "b");
  assert.deepEqual(ids(moveItem(items, "a", -1, 1)), ["h", "a", "b"]);
  assert.deepEqual(ids(moveItem(items, "b", -1, 1)), ["h", "b", "a"]);
  assert.deepEqual(ids(moveItem(items, "a", 1, 1)), ["h", "b", "a"]);
  assert.deepEqual(ids(moveItem(items, "b", 1, 1)), ["h", "a", "b"]);
  assert.deepEqual(ids(removeItem(items, "a")), ["h", "b"]);
  assert.deepEqual(ids(items), ["h", "a", "b"]);
});

test("a copy sits below, with fresh ids at every level and no jump link", () => {
  const block = { id: "b001", type: "text", props: { body: "Hi" } };
  const section = {
    id: "s001",
    type: "columns",
    anchor: "why",
    props: { layout: "one", column1: [block] },
  };
  const [first, copy, last] = duplicateItem([section, { ...section, id: "end1" }], "s001");
  assert.equal(first, section);
  assert.equal(last.id, "end1");
  const all = [first.id, copy.id, block.id, copy.props.column1[0].id];
  assert.equal(new Set(all).size, 4);
  assert.deepEqual(copy.props.column1[0].props, { body: "Hi" });
  assert.equal("anchor" in copy, false);
});

test("ids are short and never repeat", () => {
  const made = Array.from({ length: 2000 }, newId);
  assert.ok(made.every((id) => /^[a-z0-9]{8}$/.test(id)));
  assert.equal(new Set(made).size, 2000);
});

test("only a name that comes back gets a number", () => {
  assert.deepEqual(numbered(["Text", "Photo", "Text"]), [
    "Text 1",
    "Photo",
    "Text 2",
  ]);
});
