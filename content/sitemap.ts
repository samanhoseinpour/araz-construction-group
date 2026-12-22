import { pageKind } from "@/lib/cms/address";
import type { AddedPage } from "@/lib/cms/reader";
import { published } from "@/lib/site";

import { accessibilityStatement, privacyPolicy, termsOfUse } from "./legal";
import { getAllProjects } from "./projects";
import { getAllServices } from "./services";

export type SitemapEntry = {
  href: string;
  index: string;
  title: string;
};

export type SitemapGroup = {
  label: string;
  entries: SitemapEntry[];
};

/** PageHeader copy for /sitemap; the lead doubles as the meta description. */
export const sitemapHeader = {
  eyebrow: "Sitemap",
  title: "The whole site, one page.",
  lead: "Every page on the site in one place, from the main pages down to the fine print.",
};

const numbered = (
  pages: readonly { href: string; title: string }[],
): SitemapEntry[] =>
  pages.map(({ href, title }, i) => ({
    href,
    index: String(i + 1).padStart(2, "0"),
    title,
  }));

/**
 * Lean projection of the site tree for the /sitemap directory. Only live
 * routes belong here, and /styleguide stays internal.
 */
export function getSitemapGroups(
  added: readonly AddedPage[] = [],
): SitemapGroup[] {
  // Indices are derived, not hand-numbered, so gated entries (Projects while
  // unpublished) never leave a gap in the count.
  const pages = [
    { href: "/", title: "Home" },
    ...(published.projects ? [{ href: "/projects", title: "Projects" }] : []),
    { href: "/services", title: "Services" },
    { href: "/about", title: "About" },
    { href: "/faq", title: "FAQ" },
    { href: "/careers", title: "Careers" },
    { href: "/contact", title: "Contact" },
  ];

  const ofKind = (kind: ReturnType<typeof pageKind>) =>
    numbered(added.filter(({ href }) => pageKind(href) === kind));

  const groups: SitemapGroup[] = [
    {
      label: "Pages",
      entries: numbered(pages),
    },
    {
      label: "Projects",
      entries: getAllProjects().map((project) => ({
        href: `/projects/${project.slug}`,
        index: project.index,
        title: project.title,
      })),
    },
    {
      label: "Services",
      entries: getAllServices().map((service) => ({
        href: `/services/${service.slug}`,
        index: service.index,
        title: service.title,
      })),
    },
    { label: "Service pages", entries: ofKind("service") },
    { label: "Areas", entries: ofKind("area") },
    { label: "More pages", entries: ofKind("page") },
    {
      // /licenses stays unlisted here, as everywhere, until the real CSLB
      // number lands — see the README route notes.
      label: "Legal",
      entries: [
        { href: "/privacy", index: "01", title: privacyPolicy.title },
        { href: "/terms", index: "02", title: termsOfUse.title },
        { href: "/accessibility", index: "03", title: accessibilityStatement.title },
      ],
    },
  ];

  // Groups with nothing in them (Projects while unpublished) drop out
  // rather than rendering a heading over an empty list.
  return groups.filter((group) => group.entries.length > 0);
}
