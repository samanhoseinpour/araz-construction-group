import {
  type AnyColumn,
  and,
  desc,
  eq,
  isNotNull,
  notExists,
  or,
  sql,
} from "drizzle-orm";

import { docTitle } from "./content";
import { getDb } from "./index";
import { contentDocs, contentVersions, media } from "./schema";

export type MediaRow = typeof media.$inferSelect;

export async function addPhoto(
  row: Pick<
    MediaRow,
    "file" | "bytes" | "width" | "height" | "blurData" | "createdBy"
  >,
): Promise<void> {
  await getDb().insert(media).values(row);
}

/** The uploaded photos a stored record names, wherever in it they are. */
const filesIn = (record: AnyColumn) =>
  sql<string[]>`array(select distinct found[1] from regexp_matches(${record}::text, '/media/([a-z0-9-]+[.]avif)', 'g') found)`;

/**
 * Newest first, each with the pages that use it and whether an old version
 * still does.
 * shortcut: reads every stored version, keep a list of uses once that is slow.
 */
export async function listPhotos(): Promise<
  (MediaRow & {
    usedOn: { id: string; title: string; deleted: boolean }[];
    inHistory: boolean;
  })[]
> {
  const db = getDb();
  const [photos, docs, versions] = await db.batch([
    db.select().from(media).orderBy(desc(media.createdAt), media.file),
    db
      .select({
        id: contentDocs.id,
        title: docTitle,
        deleted: sql<boolean>`${isNotNull(contentDocs.deletedAt)}`,
        draft: filesIn(contentDocs.draft),
        published: filesIn(contentDocs.published),
      })
      .from(contentDocs)
      .orderBy(docTitle),
    db.select({ files: filesIn(contentVersions.record) }).from(contentVersions),
  ]);
  const inVersions = new Set(versions.flatMap(({ files }) => files));
  return photos.map((photo) => ({
    ...photo,
    usedOn: docs
      .filter((doc) => [...doc.draft, ...doc.published].includes(photo.file))
      .map(({ id, title, deleted }) => ({ id, title, deleted })),
    inHistory: inVersions.has(photo.file),
  }));
}

export async function describePhoto(file: string, alt: string): Promise<void> {
  await getDb().update(media).set({ alt }).where(eq(media.file, file));
}

/** False when any page, deleted page or old version still uses the photo. */
export async function deletePhoto(file: string): Promise<boolean> {
  const db = getDb();
  const names = (record: AnyColumn) =>
    sql`strpos(${record}::text, ${`/media/${file}`}) > 0`;
  const deleted = await db
    .delete(media)
    .where(
      and(
        eq(media.file, file),
        notExists(
          db
            .select({ id: contentDocs.id })
            .from(contentDocs)
            .where(
              or(names(contentDocs.draft), names(contentDocs.published)),
            ),
        ),
        notExists(
          db
            .select({ id: contentVersions.id })
            .from(contentVersions)
            .where(names(contentVersions.record)),
        ),
      ),
    )
    .returning({ file: media.file });
  return deleted.length > 0;
}
