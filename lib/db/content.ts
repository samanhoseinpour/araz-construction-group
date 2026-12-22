import {
  type AnyColumn,
  and,
  desc,
  eq,
  isNotNull,
  isNull,
  type SQL,
  sql,
} from "drizzle-orm";

import { adminPages } from "@/content/admin";
import type { PageRecord } from "@/lib/cms/record";

import { getDb } from "./index";
import { contentDocs, contentVersions, redirects } from "./schema";

export type Doc = typeof contentDocs.$inferSelect;
/** "changed" is live with edits that are not live yet. */
export type DocStatus = "draft" | "live" | "changed" | "deleted";
export type DocView = "all" | "live" | "drafts" | "deleted";
export type DocSummary = {
  id: string;
  title: string;
  path: string;
  livePath: string | null;
  status: DocStatus;
  updatedAt: Date;
  updatedBy: string;
};

/** The draft's main heading: a page's first section is always its heading. */
export const docTitle = sql<string>`coalesce(nullif(trim(${contentDocs.draft} #>> '{sections,0,props,title}'), ''), ${adminPages.untitled})`;

const docPath = sql<string>`${contentDocs.draft}->>'path'`;
const docStatus = sql<DocStatus>`case
  when ${contentDocs.deletedAt} is not null then 'deleted'
  when ${contentDocs.published} is null then 'draft'
  when ${contentDocs.published} = ${contentDocs.draft} then 'live'
  else 'changed' end`;

const inView: Record<DocView, SQL | undefined> = {
  all: isNull(contentDocs.deletedAt),
  live: isNotNull(contentDocs.published),
  drafts: and(isNull(contentDocs.published), isNull(contentDocs.deletedAt)),
  deleted: isNotNull(contentDocs.deletedAt),
};

/** Tells one published copy from the next. The page carries it in its HTML. */
const markOf = (publishedAt: SQL | AnyColumn) =>
  sql<string>`(extract(epoch from ${publishedAt}) * 1000)::bigint::text`;

export async function listDocs({
  view,
  q,
}: {
  view: DocView;
  q?: string;
}): Promise<DocSummary[]> {
  const words = sql`concat_ws(' ', ${docTitle}, ${docPath}, ${contentDocs.key})`;
  return getDb()
    .select({
      id: contentDocs.id,
      title: docTitle,
      path: docPath,
      livePath: contentDocs.key,
      status: docStatus,
      updatedAt: contentDocs.updatedAt,
      updatedBy: contentDocs.updatedBy,
    })
    .from(contentDocs)
    .where(
      and(
        eq(contentDocs.kind, "page"),
        inView[view],
        q ? sql`strpos(lower(${words}), lower(${q})) > 0` : undefined,
      ),
    )
    .orderBy(desc(contentDocs.updatedAt), contentDocs.id);
}

export async function getDoc(id: string): Promise<Doc | null> {
  const [doc] = await getDb()
    .select()
    .from(contentDocs)
    .where(eq(contentDocs.id, id));
  return doc ?? null;
}

export async function createDoc({
  record,
  by,
}: {
  record: PageRecord;
  by: string;
}): Promise<string> {
  const [doc] = await getDb()
    .insert(contentDocs)
    .values({ draft: record, updatedBy: by })
    .returning({ id: contentDocs.id });
  return doc.id;
}

/** The new revision, or null when another window saved since `rev`. */
export async function saveDraft({
  id,
  rev,
  record,
  by,
}: {
  id: string;
  rev: number;
  record: PageRecord;
  by: string;
}): Promise<number | null> {
  const [doc] = await getDb()
    .update(contentDocs)
    .set({
      draft: record,
      draftRev: sql`${contentDocs.draftRev} + 1`,
      updatedBy: by,
    })
    .where(
      and(
        eq(contentDocs.id, id),
        eq(contentDocs.draftRev, rev),
        isNull(contentDocs.deletedAt),
      ),
    )
    .returning({ rev: contentDocs.draftRev });
  return doc?.rev ?? null;
}

/**
 * Puts exactly the draft the caller checked online, stores the version and
 * moves the forwarding along, all or nothing: one statement, because neon-http
 * has no transactions. Null means the draft changed since `rev`.
 */
export async function publishDoc({
  id,
  rev,
  by,
}: {
  id: string;
  rev: number;
  by: string;
}): Promise<
  { path: string; previous: string | null; mark: string } | "taken" | null
> {
  try {
    const { rows } = await getDb().execute<{
      path: string;
      previous: string | null;
      mark: string;
    }>(sql`
      with before as (
        select id, key from content_docs
        where id = ${id} and draft_rev = ${rev} and deleted_at is null
        for update
      ), live as (
        update content_docs d
        set published = d.draft, key = d.draft->>'path', published_at = now(),
          updated_at = now(), updated_by = ${by}
        from before b where d.id = b.id
        returning d.id, d.key as path, b.key as previous,
          d.published as record, ${markOf(sql`d.published_at`)} as mark
      ), version as (
        insert into content_versions (doc_id, record, published_by)
        select id, record, ${by} from live
      ), freed as (
        delete from redirects r using live l where r."from" = l.path
      ), chained as (
        update redirects r set "to" = l.path from live l
        where r."to" = l.previous and l.previous <> l.path
          and r."from" <> l.path
      ), moved as (
        insert into redirects ("from", "to")
        select previous, path from live where previous <> path
        on conflict ("from") do update set "to" = excluded."to"
      )
      select path, previous, mark from live`);
    return rows[0] ?? null;
  } catch (error) {
    const { cause } = error as {
      cause?: { code?: string; constraint?: string };
    };
    if (cause?.code === "23505" && cause.constraint === "content_docs_key")
      return "taken";
    throw error;
  }
}

/** Takes a page off the site, or deletes it. Null when it was gone already. */
export async function takeOffline({
  id,
  by,
  forwardTo,
  remove,
}: {
  id: string;
  by: string;
  forwardTo: string | null;
  remove: boolean;
}): Promise<{ path: string | null } | null> {
  const { rows } = await getDb().execute<{ path: string | null }>(sql`
    with before as (
      select id, key from content_docs
      where id = ${id} and deleted_at is null
      for update
    ), off as (
      update content_docs d
      set published = null, key = null, updated_by = ${by}, updated_at = now(),
        deleted_at = case when ${remove} then now() end
      from before b where d.id = b.id
      returning b.key as path
    ), dropped as (
      delete from redirects r using off
      where ${forwardTo}::text is null and r."to" = off.path
    ), chained as (
      update redirects r set "to" = ${forwardTo} from off
      where ${forwardTo}::text is not null and r."to" = off.path
    ), moved as (
      insert into redirects ("from", "to")
      select path, ${forwardTo} from off
      where path is not null and ${forwardTo}::text is not null
      on conflict ("from") do update set "to" = excluded."to"
    )
    select path from off`);
  return rows[0] ?? null;
}

/** Brings a deleted page back as a draft. */
export async function restoreDoc({
  id,
  by,
}: {
  id: string;
  by: string;
}): Promise<boolean> {
  const restored = await getDb()
    .update(contentDocs)
    .set({ deletedAt: null, updatedBy: by })
    .where(and(eq(contentDocs.id, id), isNotNull(contentDocs.deletedAt)))
    .returning({ id: contentDocs.id });
  return restored.length > 0;
}

export async function listVersions(
  id: string,
): Promise<{ id: string; by: string; at: Date }[]> {
  return getDb()
    .select({
      id: contentVersions.id,
      by: contentVersions.publishedBy,
      at: contentVersions.createdAt,
    })
    .from(contentVersions)
    .where(eq(contentVersions.docId, id))
    .orderBy(desc(contentVersions.createdAt));
}

export async function getVersion(
  id: string,
  versionId: string,
): Promise<unknown | null> {
  const [version] = await getDb()
    .select({ record: contentVersions.record })
    .from(contentVersions)
    .where(
      and(eq(contentVersions.docId, id), eq(contentVersions.id, versionId)),
    );
  return version?.record ?? null;
}

/** Everything visitors may see. The order is fixed so that an unchanged site
 * reads back unchanged. */
export async function readPublished(): Promise<{
  pages: { id: string; path: string; mark: string; record: unknown }[];
  forwards: Record<string, string>;
}> {
  const db = getDb();
  const [pages, moved] = await db.batch([
    db
      .select({
        id: contentDocs.id,
        path: sql<string>`${contentDocs.key}`,
        mark: markOf(contentDocs.publishedAt),
        record: contentDocs.published,
      })
      .from(contentDocs)
      .where(and(eq(contentDocs.kind, "page"), isNotNull(contentDocs.key)))
      .orderBy(contentDocs.key),
    db
      .select({ from: redirects.from, to: redirects.to })
      .from(redirects)
      .orderBy(redirects.from),
  ]);
  return {
    pages,
    forwards: Object.fromEntries(moved.map(({ from, to }) => [from, to])),
  };
}
