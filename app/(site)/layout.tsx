import { SiteChrome } from "@/components/site/site-chrome";

// Nothing here reads a dynamic API, so every route under this layout prerenders
// at build time — including the footer's `new Date().getFullYear()`, which would
// otherwise stay on the build year until the next deploy. A day is plenty for
// copy that changes once a year.
export const revalidate = 86400;

export default function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <SiteChrome>{children}</SiteChrome>;
}
