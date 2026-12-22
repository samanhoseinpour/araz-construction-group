import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";

import { PageSections } from "@/components/sections/page-sections";
import { MissingPage, notFoundMetadata } from "@/components/site/not-found-page";
import { getSitemapGroups } from "@/content/sitemap";
import { isAddress, pageKind } from "@/lib/cms/address";
import { getAddedPages, getSite } from "@/lib/cms/reader";
import { pageTitle } from "@/lib/cms/record";
import { cardAlt, ogSize } from "@/lib/og/template";
import { breadcrumbNode, JsonLd, serviceNode, webPageNode } from "@/lib/seo";
import { site } from "@/lib/site";

type Props = { params: Promise<{ path: string[] }> };

export const revalidate = 3600;

export async function generateStaticParams() {
  const { pages } = await getSite();
  return pages.map(({ path }) => ({ path: path.slice(1).split("/") }));
}

async function find({ params }: Props) {
  const path = `/${(await params).path.join("/")}`;
  if (!isAddress(path)) return { path };
  const { pages, forwards } = await getSite();
  return {
    path,
    page: pages.find((page) => page.path === path),
    forward: forwards[path],
  };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { path, page } = await find(props);
  if (!page) return notFoundMetadata;
  const { title, description, noindex } = page.record.seo;
  return {
    title,
    description,
    alternates: { canonical: path },
    ...(noindex && { robots: { index: false, follow: true } }),
    // A page-level block replaces the layout's whole one, so its fields are
    // repeated. File-based cards don't work under a catch-all route.
    openGraph: {
      type: "website",
      siteName: site.name,
      locale: site.locale,
      images: [{ url: `/og${path}`, ...ogSize, alt: cardAlt(title) }],
    },
    // How the editor sees that a visitor would now get the new version.
    other: { "page-version": page.mark },
  };
}

/** Home, every parent address that opens a page, then the page itself. */
async function trailTo(path: string, title: string) {
  const names = new Map(
    getSitemapGroups(await getAddedPages())
      .flatMap(({ entries }) => entries)
      .map((entry) => [entry.href, entry.title]),
  );
  const parts = path.split("/");
  const parents = parts.slice(1, -1).flatMap((_, i) => {
    const href = parts.slice(0, i + 2).join("/");
    const name = names.get(href);
    return name ? [{ name, path: href }] : [];
  });
  return [{ name: "Home", path: "/" }, ...parents, { name: title }];
}

/** Every page made in the editor. The site's own routes win over this one. */
export default async function EditorPage(props: Props) {
  const { path, page, forward } = await find(props);
  if (!page && forward) permanentRedirect(forward);
  if (!page) return <MissingPage />;

  const { record } = page;
  const title = pageTitle(record);
  const { description } = record.seo;

  return (
    <>
      <JsonLd
        graph={[
          webPageNode({ path, title: record.seo.title, description }),
          breadcrumbNode(path, await trailTo(path, title)),
          ...(pageKind(path) === "service"
            ? [
                serviceNode({
                  slug: path.replace("/services/", ""),
                  title,
                  summary: description,
                }),
              ]
            : []),
        ]}
      />
      <PageSections record={record} />
    </>
  );
}
