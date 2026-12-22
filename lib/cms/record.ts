import { z } from "zod";

import { adminProblems } from "@/content/admin";

import { type AddressContext, addressProblem, isAddress } from "./address";
import { numbered } from "./edit";
import {
  emptyProps,
  type Field,
  type Fields,
  type Kit,
  placedSchema,
  shownFields,
} from "./fields";
import { cleanLink, parseVideo } from "./links";
import { type Section, sectionDefs, type SectionProps } from "./sections";

export type PageRecord = {
  path: string;
  seo: { title: string; description: string; noindex: boolean };
  sections: Section[];
};

/** `field` is a path such as "rows.1.photo", "column1.0.link" or "seo.title". */
export type Problem = {
  section: string | null;
  field: string;
  message: string;
};

export type CheckContext = AddressContext & {
  /** Every address on the site that opens a page. */
  live: readonly string[];
  forwards: Readonly<Record<string, string>>;
};

type Props = Record<string, unknown>;
type Placed = { type: string; props: Props };

const MAX_RECORD = 300_000;

const path = z.string().max(200);
const seo = z.object({
  title: z.string().max(120),
  description: z.string().max(300),
  noindex: z.boolean(),
});
const extras = {
  hidden: z.boolean().optional(),
  anchor: z.string().max(40).optional(),
};
const draftSchema = z.object({
  path,
  seo,
  sections: z.array(placedSchema(sectionDefs, "save", extras)),
});
const storedSchema = z
  .object({
    path: path.catch(""),
    seo: z
      .object({
        title: seo.shape.title.catch(""),
        description: seo.shape.description.catch(""),
        noindex: seo.shape.noindex.catch(false),
      })
      .catch({ title: "", description: "", noindex: false }),
    sections: z.array(z.unknown()).catch([]),
  })
  .catch({
    path: "",
    seo: { title: "", description: "", noindex: false },
    sections: [],
  });
const storedSection = placedSchema(sectionDefs, "read", extras);

/**
 * Postgres refuses NUL and half an emoji. The rest is what Word, PDFs and web
 * pages leave behind. The joiners \u200c and \u200d stay: Persian text and
 * most emoji need them.
 */
export function cleanText(text: string): string {
  return text
    .replace(/\r\n?|[\u000b\u2028\u2029]/g, "\n")
    .replace(/\t/g, " ")
    .replace(/(?!\n)[\p{Cc}\p{Cs}\u00ad\u200b\ufeff]/gu, "");
}

/** What the editor sent, cleaned, or null when the editor can't have sent it. */
export function parseDraft(input: unknown): PageRecord | null {
  let plain: unknown;
  try {
    const json = JSON.stringify(input) ?? "";
    if (json.length > MAX_RECORD) return null;
    plain = JSON.parse(json, (_, value) =>
      typeof value === "string" ? cleanText(value) : value,
    );
  } catch {
    return null;
  }
  const result = draftSchema.safeParse(plain);
  if (!result.success) return null;
  const record = result.data as PageRecord;
  const [first, ...rest] = record.sections;
  const ids = new Set(record.sections.map(({ id }) => id));
  const sound =
    first?.type === "heading" &&
    !first.hidden &&
    rest.every(({ type }) => type !== "heading") &&
    ids.size === record.sections.length;
  return sound ? record : null;
}

/** A stored record as pages need it. Whatever is broken comes out empty. */
export function readRecord(stored: unknown): PageRecord {
  const record = storedSchema.parse(stored);
  const sections = record.sections.flatMap((item) => {
    const section = storedSection.safeParse(item);
    return section.success ? [section.data as Section] : [];
  });
  if (sections[0]?.type !== "heading")
    sections.unshift({
      id: "head",
      type: "heading",
      props: emptyProps(sectionDefs.heading.fields),
    });
  return { ...record, sections };
}

/** What a page is called everywhere but on Google: its main heading. */
export function pageTitle({ sections, seo }: PageRecord): string {
  const { title } = sections[0].props as SectionProps<"heading">;
  return title.trim() || seo.title;
}

/** New sections. Google's title follows the main heading while both are equal. */
export function withSections(
  record: PageRecord,
  sections: Section[],
): PageRecord {
  const title = (list: Section[]) =>
    (list[0].props as SectionProps<"heading">).title;
  const { seo } = record;
  return {
    ...record,
    sections,
    seo:
      seo.title === title(record.sections)
        ? { ...seo, title: title(sections) }
        : seo,
  };
}

/** Sections a visitor gets to see, without types from a later release. */
export function shownSections({ sections }: PageRecord): Section[] {
  return sections.filter(
    ({ hidden, type }) => !hidden && Object.hasOwn(sectionDefs, type),
  );
}

type Spot = { field: string; label: string; def: Field; value: unknown };

/** Every field in use, with the ones inside lists and columns. */
function* spots(
  fields: Fields,
  props: Props,
  at = "",
  within = "",
): Generator<Spot> {
  for (const [name, def] of shownFields(fields, props)) {
    const field = at + name;
    const value = props[name];
    yield { field, label: within + def.label, def, value };
    if (def.kind === "list")
      for (const [i, item] of (value as Props[]).entries())
        yield* spots(
          def.item,
          item,
          `${field}.${i}.`,
          `${within}${def.one} ${i + 1}, `,
        );
    if (def.kind === "blocks") {
      const blocks = value as Placed[];
      const names = numbered(
        blocks.map(({ type }) => def.of[type]?.label ?? type),
      );
      for (const [i, { type, props }] of blocks.entries())
        if (Object.hasOwn(def.of, type))
          yield* spots(
            def.of[type].fields,
            props,
            `${field}.${i}.`,
            `${within}${def.label}, ${names[i]}, `,
          );
    }
  }
}

/** The start of what is written in something, to tell it from its neighbours. */
export function firstWords(fields: Fields, props: Props): string {
  for (const { field, def, value } of spots(fields, props)) {
    if (field === "eyebrow") continue; // says little on its own
    const text =
      def.kind === "photo"
        ? (value as { alt: string } | null)?.alt
        : def.kind === "link"
          ? (value as { label: string }).label
          : "max" in def && typeof value === "string"
            ? value
            : "";
    const words = (text ?? "")
      .replace(/\[([^\]]*)\]\([^)\n]*\)/g, "$1")
      .replace(/^\s*(#+|-)\s+|\*\*/gm, "")
      .replace(/\s+/g, " ")
      .trim();
    if (words) return words.slice(0, 80);
  }
  return "";
}

const shownSpots = (section: Section) =>
  spots(sectionDefs[section.type].fields, section.props as Props);

/** The links as typed: a link field, or [words](address "title") in a text. */
function linksAt({ def, value }: Spot): string[] {
  if (def.kind === "link") {
    const { href } = value as { href: string };
    return href.trim() ? [href] : [];
  }
  if (def.kind !== "rich") return [];
  return Array.from((value as string).matchAll(/\]\(([^)\n]*)\)/g), ([, link]) =>
    link
      .trim()
      .replace(/\s+"[^"]*"$/, "")
      .replace(/^<|>$/g, ""),
  );
}

/** The address on this site a link goes to, or null when it leads elsewhere. */
export function pageAt(href: string): string | null {
  const target = cleanLink(href)?.split(/[?#]/)[0];
  return target && (target === "/" || isAddress(target)) ? target : null;
}

function spotProblem(spot: Spot): string | null {
  const { def, value } = spot;
  const missing = (message: string) => (def.optional ? null : message);
  switch (def.kind) {
    case "text":
    case "paragraphs":
      return (value as string).trim() ? null : missing(adminProblems.empty);
    case "rich":
      if (!(value as string).trim()) return missing(adminProblems.empty);
      return linksAt(spot).every(cleanLink) ? null : adminProblems.linkInText;
    case "photo":
      if (!value) return missing(adminProblems.photo);
      return (value as { alt: string }).alt.trim()
        ? null
        : adminProblems.photoAlt;
    case "link": {
      const { label, href } = value as { label: string; href: string };
      if (!label.trim() && !href.trim()) return missing(adminProblems.empty);
      if (!cleanLink(href)) return adminProblems.link;
      return label.trim() ? null : adminProblems.linkWords;
    }
    case "video":
      return parseVideo(value as string) ? null : adminProblems.video;
    case "list":
      return (value as unknown[]).length < (def.min ?? 0)
        ? adminProblems.list
        : null;
    default:
      return null;
  }
}

/** What has to change before a page can go live, and what is worth knowing. */
export function checkPage(
  record: PageRecord,
  context: CheckContext,
): { problems: Problem[]; notes: Problem[] } {
  const problems: Problem[] = [];
  const notes: Problem[] = [];
  const page = (field: string, message: string) =>
    problems.push({ section: null, field, message });

  const address = addressProblem(record.path, context);
  if (address) page("path", address);
  if (!record.seo.title.trim()) page("seo.title", adminProblems.seoTitle);
  if (!record.seo.description.trim())
    page("seo.description", adminProblems.seoDescription);

  const shown = shownSections(record);
  if (!shown.some(({ type }) => type !== "heading"))
    page("sections", adminProblems.sections);

  const known = new Set([...context.live, ...Object.keys(context.forwards)]);
  const anchors = new Set(["main"]); // the skip link goes there
  for (const section of shown) {
    const add = (field: string, message: string) =>
      problems.push({ section: section.id, field, message });
    const props = section.props as Props;
    const { fields, needsOneOf } = (sectionDefs as Kit)[section.type];

    for (const spot of shownSpots(section)) {
      const problem = spotProblem(spot);
      if (problem) add(spot.field, `${spot.label}: ${problem}`);
      for (const target of new Set(linksAt(spot).map(pageAt)))
        if (target && target !== record.path && !known.has(target))
          notes.push({
            section: section.id,
            field: spot.field,
            message: `${spot.label}: ${target} ${adminProblems.notLive}`,
          });
    }
    if (needsOneOf) {
      const inUse = shownFields(fields, props).map(([name]) => name);
      const full = needsOneOf.some(
        (name) => inUse.includes(name) && (props[name] as unknown[]).length,
      );
      if (!full) add(needsOneOf[0], adminProblems.section);
    }
    if (section.anchor) {
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(section.anchor))
        add("anchor", adminProblems.anchor);
      else if (anchors.has(section.anchor))
        add("anchor", adminProblems.anchorTaken);
      anchors.add(section.anchor);
    }
  }
  return { problems, notes };
}

function allSpots(record: PageRecord): Spot[] {
  return shownSections(record).flatMap((section) => [...shownSpots(section)]);
}

/** The pages on this site a page links to, without "?..." and "#...". */
export function linksIn(record: PageRecord): string[] {
  const targets = allSpots(record).flatMap(linksAt).map(pageAt);
  return [...new Set(targets)].filter((target) => target !== null);
}

export function photosIn(record: PageRecord): string[] {
  const photos = allSpots(record).flatMap(({ def, value }) =>
    def.kind === "photo" && value ? [(value as { src: string }).src] : [],
  );
  return [...new Set(photos)];
}

const GREY =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 4 3'%3E%3Cpath fill='%239ca3af' d='M0 0h4v3H0z'/%3E%3C/svg%3E";

/** The page with labelled gaps, so an unfinished draft shows what goes where. */
export function fillForPreview(record: PageRecord): PageRecord {
  const copy = structuredClone(record);
  for (const section of shownSections(copy)) {
    const { fields, needsOneOf } = (sectionDefs as Kit)[section.type];
    const props = section.props as Props;
    if (needsOneOf?.every((name) => !(props[name] as unknown[]).length))
      for (const [name, def] of shownFields(fields, props))
        if (def.kind === "list") props[name] = [emptyProps(def.item)];
    fill(fields, props);
  }
  return copy;
}

function fill(fields: Fields, props: Props): void {
  for (const [name, def] of shownFields(fields, props)) {
    const value = props[name];
    const gap = `[${def.label}]`;
    if (def.kind === "list") {
      if (!(value as Props[]).length && def.min)
        props[name] = [emptyProps(def.item)];
      for (const item of props[name] as Props[]) fill(def.item, item);
    } else if (def.kind === "blocks") {
      if (!(value as unknown[]).length)
        props[name] = [{ id: name, type: "text", props: { body: gap } }];
      for (const { type, props: inner } of props[name] as Placed[])
        if (Object.hasOwn(def.of, type)) fill(def.of[type].fields, inner);
    } else if (def.optional || def.kind === "choice" || def.kind === "picks") {
      continue;
    } else if (def.kind === "photo") {
      props[name] = value ?? { src: GREY, alt: gap };
    } else if (def.kind === "link") {
      const { label, href } = value as { label: string; href: string };
      props[name] = {
        label: label.trim() || gap,
        href: cleanLink(href) ?? "#main",
      };
    } else if (def.kind === "video") {
      if (!parseVideo(value as string)) props[name] = "youtu.be/00000000000";
    } else if (!(value as string).trim()) {
      props[name] = gap;
    }
  }
}

export function splitParagraphs(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}
