import type { Metadata } from "next";

import { NewPageForm } from "@/components/admin/pages/new-page-form";
import { adminPages } from "@/content/admin";
import { services } from "@/content/services";
import { requireAdmin } from "@/lib/admin-guard";
import { getCheckContext } from "@/lib/cms/check-context";
import { listDocs } from "@/lib/db/content";

export const metadata: Metadata = { title: "New page" };

export default async function NewPagePage({
  searchParams,
}: {
  searchParams: Promise<{ copy?: string | string[] }>;
}) {
  await requireAdmin();
  const [{ copy }, { taken }, docs] = await Promise.all([
    searchParams,
    getCheckContext(),
    listDocs({ view: "all" }),
  ]);

  return (
    <div className="max-w-2xl">
      <h1 className="text-h2">{adminPages.new.title}</h1>
      <NewPageForm
        divisions={services.map(({ slug, title }) => ({ slug, title }))}
        pages={docs.map(({ id, title, path }) => ({ id, title, path }))}
        taken={taken}
        copyFrom={docs.find(({ id }) => id === copy)?.id}
      />
    </div>
  );
}
