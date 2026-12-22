import type { Metadata } from "next";

import { PageHeader } from "@/components/sections/page-header";
import { SitemapDirectory } from "@/components/sections/sitemap-directory";
import { getSitemapGroups, sitemapHeader } from "@/content/sitemap";
import { getAddedPages } from "@/lib/cms/reader";
import { breadcrumbNode, JsonLd, webPageNode } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Sitemap",
  description: sitemapHeader.lead,
  alternates: { canonical: "/sitemap" },
};

export const revalidate = 3600;

export default async function SitemapPage() {
  return (
    <>
      <JsonLd
        graph={[
          webPageNode({
            path: "/sitemap",
            title: "Sitemap",
            description: sitemapHeader.lead,
            type: "CollectionPage",
          }),
          breadcrumbNode("/sitemap", [
            { name: "Home", path: "/" },
            { name: "Sitemap" },
          ]),
        ]}
      />
      <PageHeader
        eyebrow={sitemapHeader.eyebrow}
        title={sitemapHeader.title}
        lead={sitemapHeader.lead}
      />
      <SitemapDirectory groups={getSitemapGroups(await getAddedPages())} />
    </>
  );
}
