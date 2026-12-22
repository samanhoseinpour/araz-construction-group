"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";

import { adminAddress, adminPages } from "@/content/admin";
import { startPage } from "@/content/page-starters";
import { requireAdmin } from "@/lib/admin-guard";
import { addressProblem, type PageStart } from "@/lib/cms/address";
import type { SaveResult } from "@/lib/cms/autosave";
import { getCheckContext } from "@/lib/cms/check-context";
import { CONTENT_TAG } from "@/lib/cms/reader";
import {
  checkPage,
  cleanText,
  linksIn,
  pageAt,
  type PageRecord,
  pageTitle,
  parseDraft,
  type Problem,
  readRecord,
} from "@/lib/cms/record";
import { sectionDefs } from "@/lib/cms/sections";
import {
  createDoc,
  getDoc,
  getVersion,
  publishDoc,
  readPublished,
  restoreDoc,
  saveDraft,
  takeOffline,
} from "@/lib/db/content";
import { uuidSchema } from "@/lib/validation";

// Server actions are plain POST endpoints: every one re-verifies the
// session first (house rule; see lib/admin-guard.ts).

export type NewPageInput = {
  start: PageStart | "copy";
  title: string;
  path: string;
  division?: string;
  copyFrom?: string;
};

const newPageSchema = z.object({
  start: z.enum(["blank", "service", "city", "copy"]),
  title: z
    .string()
    .max(sectionDefs.heading.fields.title.max)
    .transform((title) => cleanText(title).trim()),
  path: z.string().max(200),
  division: z.string().max(80).optional(),
  copyFrom: uuidSchema.optional(),
});

export async function createPage(
  input: NewPageInput,
): Promise<
  | { id: string }
  | { problem: string; field: "title" | "path" | "division" | "copyFrom" }
> {
  const { user } = await requireAdmin();
  const { start, title, path, division, copyFrom } = newPageSchema.parse(input);
  const copy = adminPages.new;
  const context = await getCheckContext();

  if (start === "service" && !context.divisions.includes(division ?? ""))
    return { problem: copy.division.problem, field: "division" };
  const source = start === "copy" && copyFrom ? await getDoc(copyFrom) : null;
  if (start === "copy" && !source)
    return { problem: copy.copyFrom.problem, field: "copyFrom" };
  if (!title) return { problem: copy.name.problem, field: "title" };
  const problem = addressProblem(path, context);
  if (problem) return { problem, field: "path" };

  const record = startPage({
    start: start === "copy" ? "blank" : start,
    title,
    path,
    division,
  });
  if (source) {
    const [heading, ...rest] = readRecord(source.draft).sections;
    record.sections = [
      { ...heading, props: { ...heading.props, title } } as typeof heading,
      ...rest,
    ];
  }
  const id = await createDoc({ record, by: user.name });
  revalidatePath("/admin/pages");
  return { id };
}

/** Replaces the draft, unless another window did since revision `rev`. */
async function replaceDraft(
  id: string,
  rev: number,
  record: PageRecord,
  by: string,
): Promise<SaveResult> {
  // No revalidatePath: it would send the whole editor back with every save.
  const saved = await saveDraft({
    id,
    rev: z.number().int().parse(rev),
    record,
    by,
  });
  if (saved !== null) return { ok: true, rev: saved };
  const doc = await getDoc(id);
  if (!doc || doc.deletedAt) return { ok: false, reason: "deleted" };
  return {
    ok: false,
    reason: "changed",
    rev: doc.draftRev,
    by: doc.updatedBy,
  };
}

export async function savePage(
  id: string,
  rev: number,
  record: unknown,
): Promise<SaveResult> {
  const { user } = await requireAdmin();
  const own = uuidSchema.parse(id);
  const draft = parseDraft(record);
  if (!draft) return { ok: false, reason: "invalid" };
  return replaceDraft(own, rev, draft, user.name);
}

/** The draft becomes what visitors see again. */
export async function discardChanges(
  id: string,
  rev: number,
): Promise<SaveResult> {
  const { user } = await requireAdmin();
  const own = uuidSchema.parse(id);
  const live = (await getDoc(own))?.published;
  if (!live) return { ok: false, reason: "invalid" };
  // As it is, so that afterwards nothing is left to publish.
  return replaceDraft(own, rev, live as PageRecord, user.name);
}

/** An earlier version becomes the draft. The page keeps its present address. */
export async function bringBack(
  id: string,
  versionId: string,
  rev: number,
): Promise<SaveResult> {
  const { user } = await requireAdmin();
  const own = uuidSchema.parse(id);
  const [doc, version] = await Promise.all([
    getDoc(own),
    getVersion(own, uuidSchema.parse(versionId)),
  ]);
  if (!doc || !version) return { ok: false, reason: "invalid" };
  const { path } = readRecord(doc.draft);
  return replaceDraft(own, rev, { ...readRecord(version), path }, user.name);
}

export type PublishResult =
  | {
      ok: true;
      path: string;
      previous: string | null;
      /** Stands in the page's HTML once visitors get this version. */
      mark: string;
      /** Worth a look, such as links to pages that aren't live yet. */
      notes: Problem[];
    }
  | { ok: false; reason: "changed" }
  | { ok: false; reason: "problems"; problems: Problem[] };

/** Puts the saved draft online, or says what is missing. It checks the draft
 * in the database, never one that the browser sends. */
export async function publishPage(
  id: string,
  rev: number,
): Promise<PublishResult> {
  const { user } = await requireAdmin();
  const own = uuidSchema.parse(id);
  const doc = await getDoc(own);
  if (!doc || doc.deletedAt || doc.draftRev !== rev)
    return { ok: false, reason: "changed" };
  const { problems, notes } = checkPage(
    readRecord(doc.draft),
    await getCheckContext(own),
  );
  if (problems.length) return { ok: false, reason: "problems", problems };

  const live = await publishDoc({ id: own, rev, by: user.name.slice(0, 80) });
  if (!live) return { ok: false, reason: "changed" };
  if (live === "taken") {
    const problem = { section: null, field: "path", message: adminAddress.taken };
    return { ok: false, reason: "problems", problems: [problem] };
  }
  // No revalidatePath either: the editor would jump to its top. It asks for
  // fresh data itself.
  revalidateTag(CONTENT_TAG, "max");
  return { ok: true, ...live, notes };
}

/** The live pages with a link to this one, to warn before it goes away. */
export async function pagesLinkingTo(
  id: string,
): Promise<{ path: string; title: string }[]> {
  await requireAdmin();
  const own = uuidSchema.parse(id);
  const { pages } = await readPublished();
  const address = pages.find((page) => page.id === own)?.path;
  if (!address) return [];
  return pages
    .filter((page) => page.id !== own)
    .map(({ path, record }) => ({ path, record: readRecord(record) }))
    .filter(({ record }) => linksIn(record).includes(address))
    .map(({ path, record }) => ({ path, title: pageTitle(record) }));
}

type Gone = { path: string | null; problem?: string };

async function takeAway(
  id: string,
  forwardTo: string | null,
  by: string,
  remove: boolean,
): Promise<Gone> {
  const own = uuidSchema.parse(id);
  const typed = z.string().max(300).nullable().parse(forwardTo)?.trim();
  const target = typed ? pageAt(typed) : null;
  if (typed) {
    const [doc, { live }] = await Promise.all([getDoc(own), getCheckContext()]);
    if (!target || !live.includes(target) || target === doc?.key)
      return { path: null, problem: adminPages.forward.problem };
  }
  const gone = await takeOffline({ id: own, by, forwardTo: target, remove });
  if (gone?.path) revalidateTag(CONTENT_TAG, "max");
  revalidatePath("/admin/pages");
  return { path: gone?.path ?? null };
}

/** Answers with the address that went away, or with what is wrong. */
export async function unpublishPage(
  id: string,
  forwardTo: string | null,
): Promise<Gone> {
  const { user } = await requireAdmin();
  return takeAway(id, forwardTo, user.name, false);
}

export async function deletePage(
  id: string,
  forwardTo: string | null,
): Promise<Gone> {
  const { user } = await requireAdmin();
  return takeAway(id, forwardTo, user.name, true);
}

export async function restorePage(id: string): Promise<void> {
  const { user } = await requireAdmin();
  await restoreDoc({ id: uuidSchema.parse(id), by: user.name });
  revalidatePath("/admin/pages");
}
