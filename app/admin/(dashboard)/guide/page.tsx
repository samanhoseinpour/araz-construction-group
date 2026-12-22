import type { Metadata } from "next";

import { RichText } from "@/components/sections/rich-text";
import { adminGuide } from "@/content/admin";
import { requireAdmin } from "@/lib/admin-guard";

export const metadata: Metadata = { title: "Guide" };

export default async function GuidePage() {
  await requireAdmin();

  return (
    <div>
      <h1 className="text-h2">{adminGuide.title}</h1>
      <p className="mt-3 max-w-prose text-muted-foreground">
        {adminGuide.lead}
      </p>
      {adminGuide.parts.map(({ title, text }) => (
        <section key={title} className="mt-10">
          <h2 className="mb-4 text-h3">{title}</h2>
          <RichText>{text}</RichText>
        </section>
      ))}
    </div>
  );
}
