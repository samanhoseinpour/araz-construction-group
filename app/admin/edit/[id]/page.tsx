import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { PageEditor } from "@/components/admin/editor/page-editor";
import { faqTopics } from "@/content/faq";
import { services } from "@/content/services";
import { sitePhotos } from "@/content/site-photos";
import { requireAdmin } from "@/lib/admin-guard";
import { getCheckContext } from "@/lib/cms/check-context";
import { readRecord } from "@/lib/cms/record";
import { getDoc } from "@/lib/db/content";
import { listPhotos } from "@/lib/db/media";
import { storeReady } from "@/lib/media-store";
import { uuidSchema } from "@/lib/validation";

export const metadata: Metadata = { title: "Page editor" };

export default async function EditPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ section?: string | string[] }>;
}) {
  await requireAdmin();
  const id = uuidSchema.safeParse((await params).id);
  const doc = id.success ? await getDoc(id.data) : null;
  if (!doc) notFound();
  if (doc.deletedAt) redirect("/admin/pages?view=deleted");

  const [{ addresses }, uploaded, { section }] = await Promise.all([
    getCheckContext(doc.id),
    listPhotos(),
    searchParams,
  ]);

  return (
    <PageEditor
      id={doc.id}
      rev={doc.draftRev}
      record={readRecord(doc.draft)}
      section={typeof section === "string" ? section : undefined}
      photos={[
        ...uploaded.map(({ file, alt, blurData, width }) => ({
          src: `/media/${file}`,
          alt,
          blurData,
          width,
          uploaded: true,
        })),
        ...sitePhotos(),
      ]}
      photosReady={storeReady()}
      picks={{
        divisions: services.map(({ slug, title }) => ({
          value: slug,
          label: title,
        })),
        questions: faqTopics.flatMap(({ faqs }) =>
          faqs.flatMap(({ id, question }) =>
            id ? [{ value: id, label: question }] : [],
          ),
        ),
      }}
      addresses={addresses}
    />
  );
}
