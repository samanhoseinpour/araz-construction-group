import "server-only";

import { unstable_cache } from "next/cache";
import { cache } from "react";

import { readPublished } from "@/lib/db/content";

import { type PageRecord, pageTitle, photosIn, readRecord } from "./record";

export const CONTENT_TAG = "content";

export type LivePage = { path: string; mark: string; record: PageRecord };

/** A page made in the editor, as the sitemaps list it. */
export type AddedPage = {
  href: string;
  title: string;
  description: string;
  images: string[];
};

// shortcut: one saved copy holds every live page, split it when it nears 2 MB
// (about 250 pages). One read an hour is what lets the free database sleep.
const readSaved = unstable_cache(
  readPublished,
  // Keyed by deployment, so a deploy never starts from an older saved copy.
  ["site-content", process.env.VERCEL_DEPLOYMENT_ID ?? "local"],
  { tags: [CONTENT_TAG], revalidate: 3600 },
);

/**
 * Everything the editor has put online. A database error is thrown on
 * purpose: a page being refreshed keeps its last good copy, and a deploy
 * fails instead of going out without its pages.
 */
export const getSite = cache(
  async (): Promise<{
    pages: LivePage[];
    forwards: Record<string, string>;
  }> => {
    if (!process.env.DATABASE_URL) return { pages: [], forwards: {} };
    const { pages, forwards } = await readSaved();
    return {
      pages: pages.map((page) => ({
        ...page,
        record: readRecord(page.record),
      })),
      forwards,
    };
  },
);

/** The live pages, without the ones he hides from Google. */
export async function getAddedPages(): Promise<AddedPage[]> {
  const { pages } = await getSite();
  return pages
    .filter(({ record }) => !record.seo.noindex)
    .map(({ path, record }) => ({
      href: path,
      title: pageTitle(record),
      description: record.seo.description,
      images: photosIn(record),
    }));
}
