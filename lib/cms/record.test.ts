import assert from "node:assert/strict";
import { test } from "node:test";

import { blurProps, photoProps } from "../../content/blur";
import { faqTopics } from "../../content/faq";
import { siteImages } from "../../content/images";
import { startPage } from "../../content/page-starters";
import { emptyProps } from "./fields";
import {
  checkPage,
  type CheckContext,
  fillForPreview,
  firstWords,
  linksIn,
  type PageRecord,
  parseDraft,
  photosIn,
  readRecord,
  splitParagraphs,
  withSections,
} from "./record";
import {
  type Section,
  sectionDefs,
  type SectionProps,
  type SectionType,
} from "./sections";

const context: CheckContext = {
  taken: ["/areas/taken"],
  divisions: ["energy-infrastructure"],
  live: ["/", "/about", "/contact", "/areas/irvine"],
  forwards: {},
};
const photo = { src: "/images/about/about-site-walk-deck.avif", alt: "A deck" };

function make<T extends SectionType>(
  id: string,
  type: T,
  props: Partial<SectionProps<T>> = {},
  extra: { hidden?: boolean; anchor?: string } = {},
) {
  const empty = emptyProps(sectionDefs[type].fields) as SectionProps<T>;
  return { id, type, props: { ...empty, ...props }, ...extra } as Section;
}

/** A page with nothing missing, plus whatever a test adds. */
function page(...added: unknown[]): PageRecord {
  return {
    path: "/areas/irvine",
    seo: { title: "Irvine", description: "Work in Irvine.", noindex: false },
    sections: [
      make("a001", "heading", { title: "Irvine" }),
      make("a002", "statement", { statement: "Built once." }),
      ...(added as Section[]),
    ],
  };
}

function text(body: string) {
  const block = { id: "t001", type: "text" as const, props: { body } };
  return make("c001", "columns", { column1: [block] });
}

const where = (list: { section: string | null; field: string }[]) =>
  list.map(({ section, field }) => `${section}:${field}`);
const problems = (record: PageRecord) =>
  where(checkPage(record, context).problems);

test("cleans text the database would refuse", () => {
  const draft = page();
  draft.sections[0] = make("a001", "heading", {
    title:
      "Crew 👷\u200b cut \ud83d\u0000\r\nnext\u000bline\ufeff \u0645\u06cc\u200c\u0634\u0648\u062f",
  });
  const props = parseDraft(draft)!.sections[0].props;
  assert.equal(
    (props as SectionProps<"heading">).title,
    "Crew 👷 cut \nnext\nline \u0645\u06cc\u200c\u0634\u0648\u062f",
  );
});

test("refuses records the editor could not have made", () => {
  const good = page();
  const [heading, statement] = good.sections;
  const foreign = { src: "https://evil.example/x.avif", alt: "x" };
  const cases: Record<string, unknown> = {
    "no heading first": { ...good, sections: [statement, heading] },
    "two headings": page(make("a003", "heading", { title: "Again" })),
    "a hidden heading": {
      ...good,
      sections: [{ ...heading, hidden: true }, statement],
    },
    "the same id twice": page(make("a002", "statement")),
    "over 300,000 characters": page({
      id: "big1",
      type: "later",
      props: { text: "x".repeat(300_000) },
    }),
    "a photo from another site": page(
      make("r001", "rows", { rows: [{ text: "x", photo: foreign }] }),
    ),
    "text over its limit": page(
      make("s001", "statement", { statement: "x".repeat(241) }),
    ),
    null: null,
  };
  assert.ok(parseDraft(good));
  for (const [why, bad] of Object.entries(cases))
    assert.equal(parseDraft(bad), null, why);
});

test("keeps sections from a later release and ignores them when checking", () => {
  const later = { id: "zz01", type: "later", props: { any: [1] } };
  const record = parseDraft(page(later))!;
  assert.deepEqual(record.sections.at(-1), later);
  assert.deepEqual(problems(record), []);
});

test("reads any stored data without failing", () => {
  for (const broken of [
    null,
    {},
    { sections: "x" },
    { sections: [{ id: 5 }] },
    { sections: [make("a002", "statement")] },
  ])
    assert.equal(readRecord(broken).sections[0].type, "heading");
  assert.deepEqual(readRecord(page()), page());
});

test("lists what is missing and where", () => {
  const record = startPage({
    start: "service",
    title: "EV charging",
    path: "/services/energy-infrastructure/ev-charging",
    division: "energy-infrastructure",
  });
  const ids = ["head", "rows", "list", "steps", "faq", "cta"];
  record.sections.forEach((section, i) => (section.id = ids[i]));
  assert.deepEqual(problems(record), [
    "null:seo.description",
    "rows:rows.0.text",
    "list:heading",
    "list:items.0.text",
    "steps:heading",
    "steps:items.0.title",
    "steps:items.0.text",
    "faq:heading",
    "faq:picks",
  ]);
  const noItems = page(make("steps", "steps", { heading: "How" }));
  assert.deepEqual(problems(noItems), ["steps:items"]);
  assert.deepEqual(problems({ ...page(), path: "/areas/taken" }), ["null:path"]);
});

test("checks only what will show", () => {
  const empty = make("e001", "steps", {}, { hidden: true });
  assert.deepEqual(problems(page(empty)), []);

  const heading = { id: "h001", type: "heading" as const, props: { text: "" } };
  const body = { id: "t001", type: "text" as const, props: { body: "Hi" } };
  const oneColumn = { column1: [body], column3: [heading] };
  assert.deepEqual(problems(page(make("c001", "columns", oneColumn))), []);
  const onlyHidden = make("c001", "columns", { column3: [body] });
  assert.deepEqual(problems(page(onlyHidden)), ["c001:column1"]);

  const nothing = page();
  nothing.sections[1].hidden = true;
  assert.deepEqual(problems(nothing), ["null:sections"]);
});

test("a block from a later release doesn't shift the ones after it", () => {
  const later = { id: "l001", type: "later", props: {} } as never;
  const heading = { id: "h001", type: "heading" as const, props: { text: "" } };
  const columns = make("c001", "columns", { column1: [later, heading] });
  assert.deepEqual(problems(page(columns)), ["c001:column1.1.text"]);
});

test("half-filled extras still count", () => {
  const noAlt = { rows: [{ text: "x", photo: { ...photo, alt: " " } }] };
  assert.deepEqual(problems(page(make("rows", "rows", noAlt))), [
    "rows:rows.0.photo",
  ]);
  const intro = {
    eyebrow: "x",
    heading: "x",
    body: "x",
    photo1: photo,
    photo2: photo,
  };
  for (const link of [
    { label: "Read more", href: "" },
    { label: "", href: "/about" },
    { label: "Read more", href: "javascript:alert(1)" },
  ])
    assert.deepEqual(problems(page(make("intro", "intro", { ...intro, link }))), [
      "intro:link",
    ]);
  assert.deepEqual(problems(page(make("intro", "intro", intro))), []);
  assert.deepEqual(problems(page(text("[x](javascript:alert(1))"))), [
    "c001:column1.0.body",
  ]);
  const anchored = (id: string, anchor: string) =>
    make(id, "statement", { statement: "x" }, { anchor });
  const pair = page(anchored("b000", "why"), anchored("b001", "why"));
  assert.deepEqual(problems(pair), ["b001:anchor"]);
  assert.deepEqual(problems(page(anchored("b001", "main"))), ["b001:anchor"]);
});

test("a link to a page that isn't live is a note, not a problem", () => {
  const cta = (href: string) =>
    page(make("cta1", "contact", { heading: "x", link: { label: "x", href } }));
  const { problems, notes } = checkPage(cta("/areas/tustin"), context);
  assert.deepEqual(problems, []);
  assert.match(notes[0].message, /\/areas\/tustin/);
  for (const fine of ["/contact?service=x", "/", "#why", "https://example.com"])
    assert.deepEqual(checkPage(cta(fine), context).notes, [], fine);
  const forwards = { "/areas/tustin": "/areas/irvine" };
  const moved = checkPage(cta("/areas/tustin"), { ...context, forwards });
  assert.deepEqual(moved.notes, []);
});

test("finds the links and photos a page shows", () => {
  const body =
    "See [Irvine](/areas/irvine#work) and [x](https://example.com) and [Irvine](/areas/irvine)";
  assert.deepEqual(linksIn(page(text(body))), ["/areas/irvine"]);
  const titled = page(text('[Irvine](/areas/irvine "Our work there")'));
  assert.deepEqual(linksIn(titled), ["/areas/irvine"]);
  assert.deepEqual(problems(titled), []);
  assert.deepEqual(problems(page(text("[x](/los angeles)"))), [
    "c001:column1.0.body",
  ]);
  const row = { rows: [{ text: "x", photo }] };
  const shown = make("r001", "rows", row);
  const hidden = make("r002", "rows", row, { hidden: true });
  assert.deepEqual(photosIn(page(shown)), [photo.src]);
  assert.deepEqual(photosIn(page(hidden)), []);
});

test("every starter is valid, and every section can be previewed empty", () => {
  const division = "energy-infrastructure";
  for (const start of ["blank", "service", "city"] as const)
    assert.ok(parseDraft(startPage({ start, title: "T", path: "/t", division })));
  for (const type of Object.keys(sectionDefs) as SectionType[]) {
    const record = type === "heading" ? page() : page(make("e001", type));
    if (type === "heading") record.sections[0] = make("a001", "heading");
    const before = structuredClone(record);
    assert.deepEqual(problems(fillForPreview(record)), [], type);
    assert.deepEqual(record, before, "the draft itself stays as it was");
  }
});

test("any run of new lines starts a new paragraph", () => {
  assert.deepEqual(splitParagraphs(" one\ntwo\n\n \nthree\n"), [
    "one",
    "two",
    "three",
  ]);
});

test("every question has an id of its own", () => {
  const ids = faqTopics.flatMap(({ faqs }) => faqs.map((faq) => faq.id));
  assert.ok(ids.every((id) => /^[a-z]+(-[a-z]+)*$/.test(id ?? "")));
  assert.equal(new Set(ids).size, ids.length);
});

test("a half-typed link or video doesn't make its section vanish", () => {
  const page = startPage({ start: "blank", title: "T", path: "/t" });
  page.sections.push(
    {
      id: "cta1",
      type: "contact",
      props: {
        ...emptyProps(sectionDefs.contact.fields),
        link: { label: "Call", href: "htt" },
      },
    },
    {
      id: "cols",
      type: "columns",
      props: {
        ...emptyProps(sectionDefs.columns.fields),
        column1: [
          {
            id: "vid1",
            type: "video",
            props: { url: "https://youtu.be/dQw4", title: "", cover: null },
          },
        ],
      },
    },
  );
  const [contact, columns] = fillForPreview(page).sections.slice(-2);
  const { link } = contact.props as SectionProps<"contact">;
  assert.deepEqual(link, { label: "Call", href: "#main" });
  const [video] = (columns.props as SectionProps<"columns">).column1;
  assert.match((video.props as { url: string }).url, /0{11}$/);
});

test("a photo keeps its own blur and side", () => {
  const blurData = "data:image/jpeg;base64,AA==";
  assert.deepEqual(
    photoProps({ src: "/media/a-11111111.avif", alt: "", blurData, side: "top" }),
    {
      placeholder: "blur",
      blurDataURL: blurData,
      style: { objectPosition: "top" },
    },
  );
  const { src } = siteImages.contactCta;
  assert.deepEqual(photoProps({ src, alt: "" }), blurProps(src));
});

test("a section is known by its first words", () => {
  const { fields } = sectionDefs.points;
  const words = (props: object) =>
    firstWords(fields, { ...emptyProps(fields), ...props });
  assert.equal(words({}), "");
  assert.equal(
    words({ eyebrow: "Small", heading: " ", lead: "- A **big**\n[job](/about)" }),
    "A big job",
  );
  assert.equal(words({ eyebrow: "Small", photo }), "A deck");
});

test("two blocks of a kind are told apart", () => {
  const column1 = ["b001", "b002"].map((id) => ({
    id,
    type: "text" as const,
    props: { body: "" },
  }));
  const { problems } = checkPage(
    page(make("c001", "columns", { column1 })),
    context,
  );
  assert.deepEqual(
    problems.map(({ message }) => message.split(":")[0]),
    ["Column 1, Text 1, Text", "Column 1, Text 2, Text"],
  );
});

test("Google's title follows the main heading until it has words of its own", () => {
  const renamed = (record: PageRecord, title: string) =>
    withSections(record, [
      make("a001", "heading", { title }),
      ...record.sections.slice(1),
    ]);
  const next = renamed(page(), "Tustin");
  assert.equal(next.seo.title, "Tustin");
  const own = { ...next, seo: { ...next.seo, title: "Work in Tustin" } };
  assert.equal(renamed(own, "Orange").seo.title, "Work in Tustin");
});
