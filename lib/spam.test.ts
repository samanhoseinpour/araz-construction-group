import assert from "node:assert/strict";
import { test } from "node:test";

import { site } from "./site";
import { looksLikeSpam } from "./spam";

// Every message here is invented. Never paste a real enquiry in: the inbox is
// personal data and this repo is not the place for it.
type Enquiry = Parameters<typeof looksLikeSpam>[0];

const host = new URL(site.url).hostname;
const types = Array.from({ length: 8 }, (_, i) => `Type ${i + 1}`);
const email = "sam@example.com";

// Each phrase arrives with every project type ticked, which is one sign on its
// own. A phrase that counts as a sign tips it over; anything else must not.
const signs: Record<string, string> = {
  "our bare address": `We looked at ${host} today.`,
  "our address as a full link": `Regarding https://www.${host}/`,
  "SEO offer": "Affordable SEO packages for contractors.",
  "backlink offer": "We sell quality backlinks.",
  "guest post request": "Do you accept guest posts?",
  "do-follow links": "Every link is do-follow.",
  "search index notice": "You are missing from the search index.",
  "unsubscribe footer": "Reply STOP to unsubscribe.",
  "traffic offer": "We can double your website traffic.",
  "video offer": "We produce short explainer videos.",
  "redesign offer": "Interested in a website redesign?",
  "takeoff service": "We provide quantity take-offs for builders.",
};

const ordinary: Record<string, string> = {
  "a plain request": "Can you send an estimate for this scope of work?",
  "quotes our mailbox": `I wrote to info@${host} last week.`,
  "links one of our pages": `Saw https://${host}/services/energy, need chargers.`,
  "a client named Seo": "Thanks, Daniel Seo",
  "a link to plans": "Plans: https://files.example.com/plans.pdf",
  "mentions a traffic study": "The city wants a traffic study before grading.",
};

// One sign on its own, the way a real client might show it.
const alone: Record<string, Partial<Enquiry>> = {
  "name and email only": {},
  "every project type ticked": { services: types, message: "Mixed-use site." },
  "says where they found us": {
    services: types.slice(0, 1),
    message: `I found you at www.${host} and need a quote for four chargers.`,
  },
  "asks for a takeoff": {
    message: "Please include a quantity takeoff with your bid.",
  },
  "an SEO agency hiring a builder": {
    message: "We're an SEO agency and need a tenant improvement contractor.",
  },
};

const check = (enquiry: Partial<Enquiry>) =>
  looksLikeSpam({ email, ...enquiry }, types.length);

for (const [name, message] of Object.entries(signs)) {
  test(`holds with every type ticked: ${name}`, () => {
    assert.equal(check({ services: types, message }), true);
  });
}

for (const [name, message] of Object.entries(ordinary)) {
  test(`passes with every type ticked: ${name}`, () => {
    assert.equal(check({ services: types, message }), false);
  });
}

for (const [name, enquiry] of Object.entries(alone)) {
  test(`passes alone: ${name}`, () => {
    assert.equal(check(enquiry), false);
  });
}

test("holds our address together with a pitch", () => {
  const message = `Does ${host} accept guest posts?`;
  assert.equal(check({ message }), true);
});

test("holds a sender domain imitating ours, with no other sign", () => {
  assert.equal(check({ email: `notice@search-${host}` }), true);
});

test("passes a sender on our own domain", () => {
  assert.equal(check({ email: `office@${host}` }), false);
});
