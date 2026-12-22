import { getSite } from "@/lib/cms/reader";
import { pageTitle } from "@/lib/cms/record";
import { brandCard } from "@/lib/og/template";

export const revalidate = 3600;

/** None at build time: a card is drawn when first asked for, then kept. */
export function generateStaticParams() {
  return [];
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const path = `/${(await params).path.join("/")}`;
  const { pages } = await getSite();
  const page = pages.find((page) => page.path === path);
  if (!page) return new Response(null, { status: 404 });
  return brandCard({ title: pageTitle(page.record) });
}
