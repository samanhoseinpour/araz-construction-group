import assert from "node:assert/strict";
import { mock, test } from "node:test";

import { waitForPage } from "./wait-for-page";

/** Waits for "new" while the page answers these in turn, on a fast clock. */
async function waiting(answers: (string | Error)[]) {
  let loads = 0;
  const loading = mock.method(globalThis, "fetch", async () => {
    const answer = answers[loads++];
    if (answer instanceof Error) throw answer;
    return new Response(answer);
  });
  mock.timers.enable({ apis: ["setTimeout"] });
  let done = false;
  const ready = waitForPage("/x", ({ status, html }) => {
    return status === 200 && html === "new";
  }).finally(() => (done = true));
  while (!done) {
    await new Promise(setImmediate);
    mock.timers.tick(1000);
  }
  mock.timers.reset();
  loading.mock.restore();
  return { ready: await ready, loads };
}

test("loads a page until it is ready", async () => {
  assert.deepEqual(await waiting(["old", "old", "new"]), {
    ready: true,
    loads: 3,
  });
  assert.deepEqual(await waiting([new Error("offline"), "new"]), {
    ready: true,
    loads: 2,
  });
});

test("gives up after 15 tries", async () => {
  assert.deepEqual(await waiting(Array(20).fill("old")), {
    ready: false,
    loads: 15,
  });
});
