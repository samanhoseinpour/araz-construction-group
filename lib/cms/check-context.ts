import "server-only";

import { services } from "@/content/services";
import { getSitemapGroups } from "@/content/sitemap";
import { readPublished } from "@/lib/db/content";

import { type CheckContext, pageTitle, readRecord } from "./record";

/**
 * What the checks need to know about the rest of the site, straight from the
 * database. `exceptId` is the page being checked: its own address is free.
 */
export async function getCheckContext(
  exceptId?: string,
): Promise<CheckContext & { addresses: { href: string; title: string }[] }> {
  const { pages, forwards } = await readPublished();
  const addresses = [
    ...getSitemapGroups().flatMap(({ entries }) => entries),
    ...pages.map(({ path, record }) => ({
      href: path,
      title: pageTitle(readRecord(record)),
    })),
  ].map(({ href, title }) => ({ href, title }));
  return {
    taken: pages.filter(({ id }) => id !== exceptId).map(({ path }) => path),
    divisions: services.map(({ slug }) => slug),
    live: addresses.map(({ href }) => href),
    forwards,
    addresses,
  };
}
