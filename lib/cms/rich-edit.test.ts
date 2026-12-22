import assert from "node:assert/strict";
import { test } from "node:test";

import { markLines, markWords, type TextEdit } from "./rich-edit";

const after = (text: string, { from, to, insert }: TextEdit) =>
  text.slice(0, from) + insert + text.slice(to);

test("bold goes around the chosen words, and comes off again", () => {
  const bold = (text: string, from: number, to: number) =>
    after(text, markWords(text, from, to, "**", "words"));
  assert.equal(bold("one two three", 4, 7), "one **two** three");
  assert.equal(bold("one **two** three", 4, 11), "one two three");
  assert.equal(bold("one **two** three", 6, 9), "one two three", "one word");
  assert.equal(bold("**one** and **two**", 0, 19), "one and two");
  assert.equal(bold("one two ", 4, 8), "one **two** ", "spaces stay outside");
  assert.equal(
    bold("- one\n\n## two", 0, 13),
    "- **one**\n\n## **two**",
    "line by line, after the list and heading marks",
  );
});

test("with nothing chosen, it puts words there to type over", () => {
  assert.deepEqual(markWords("ab", 1, 1, "_", "words"), {
    from: 1,
    to: 1,
    insert: "_words_",
    select: [2, 7],
  });
});

test("headings and lists start the chosen lines, and stop again", () => {
  const list = (text: string, from: number, to = from) =>
    after(text, markLines(text, from, to, "- "));
  assert.equal(list("one\ntwo\n\nthree", 1, 10), "- one\n- two\n\n- three");
  assert.equal(list("- one\n- two", 0, 11), "one\ntwo");
  assert.equal(list("a\nb\nc", 2), "a\n- b\nc");
  assert.equal(list("\na", 0), "- \na", "an empty first line");
  assert.equal(list("a\nb\nc", 2, 4), "a\n- b\nc", "up to the line break");
  assert.equal(list("", 0), "- ");
  assert.equal(list("## one", 3), "- one", "one or the other");
});
