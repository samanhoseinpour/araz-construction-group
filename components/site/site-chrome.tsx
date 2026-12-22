import { SmoothScroll } from "@/components/motion/smooth-scroll";
import { BackToTop } from "@/components/site/back-to-top";
import { ScrollProgress } from "@/components/site/scroll-progress";
import { ScrollThumb } from "@/components/site/scroll-thumb";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { SkipLink } from "@/components/site/skip-link";
import { getNavPanels } from "@/content/nav";
import { JsonLd, organizationNode, websiteNode } from "@/lib/seo";

/** The frame every public page sits in, and the editor's preview with it. */
export function SiteChrome({
  children,
  smooth = true,
}: {
  children: React.ReactNode;
  /** Smooth scrolling on desktop. */
  smooth?: boolean;
}) {
  return (
    <>
      {/* Site-wide entity nodes, once for every public route; pages add
          their own WebPage/BreadcrumbList nodes and stitch to these by @id. */}
      <JsonLd graph={[organizationNode(), websiteNode()]} />
      <SkipLink />
      {/* Marketing pages only — /styleguide keeps native scroll on purpose. */}
      {smooth && <SmoothScroll />}
      <ScrollProgress />
      <ScrollThumb />
      <SiteHeader panels={getNavPanels()} />
      {/* id + tabIndex make main the skip-link / back-to-top focus target;
          scroll-mt-16 keeps the 64px header contract on native-scroll paths;
          plain outline-none (not focus-visible:) so neither the keyboard jump
          nor the back-to-top's programmatic focus rings the whole page. */}
      <main id="main" tabIndex={-1} className="flex-1 scroll-mt-16 outline-none">
        {children}
      </main>
      <SiteFooter />
      <BackToTop />
    </>
  );
}
