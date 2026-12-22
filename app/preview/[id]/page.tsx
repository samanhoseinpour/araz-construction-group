import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PreviewBridge } from "@/components/admin/editor/preview-bridge";
import { PageSections } from "@/components/sections/page-sections";
import { SiteChrome } from "@/components/site/site-chrome";
import { requireAdmin } from "@/lib/admin-guard";
import { fillForPreview, readRecord } from "@/lib/cms/record";
import { getDoc } from "@/lib/db/content";
import { uuidSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Preview",
  robots: { index: false, follow: false },
};

/**
 * A draft as visitors would see it, for signed-in admins. It sits outside
 * /admin because nothing under /admin may be framed. No loading.tsx here: it
 * would answer 200 before the sign-in and the page are checked.
 */
export default async function PreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const id = uuidSchema.safeParse((await params).id);
  const doc = id.success ? await getDoc(id.data) : null;
  if (!doc) notFound();

  return (
    <SiteChrome smooth={false}>
      <PageSections record={fillForPreview(readRecord(doc.draft))} preview />
      <PreviewBridge rev={doc.draftRev} />
    </SiteChrome>
  );
}
