import type { Metadata } from "next";
import { z } from "zod";

import { formatRelative } from "@/components/admin/dates";
import { PageList } from "@/components/admin/pages/page-list";
import { adminPages } from "@/content/admin";
import { requireAdmin } from "@/lib/admin-guard";
import { getCheckContext } from "@/lib/cms/check-context";
import { listDocs } from "@/lib/db/content";
import { firstParam, searchSchema } from "@/lib/validation";

export const metadata: Metadata = { title: "Pages" };

// A hand-edited URL falls back to the whole list, never to an error.
const paramsSchema = z.object({
  view: firstParam(z.enum(["all", "live", "drafts", "deleted"])).catch("all"),
  q: firstParam(searchSchema).catch(undefined),
});

export default async function PagesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const { view, q } = paramsSchema.parse(await searchParams);
  const [docs, { addresses }] = await Promise.all([
    listDocs({ view, q }),
    getCheckContext(),
  ]);

  return (
    <PageList
      rows={docs.map(({ updatedAt, updatedBy, ...doc }) => ({
        ...doc,
        changed: `${adminPages.changed} ${formatRelative(updatedAt)} ${adminPages.by} ${updatedBy}`,
      }))}
      view={view}
      q={q}
      addresses={addresses}
    />
  );
}
