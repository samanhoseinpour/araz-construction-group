import { llmsText } from "@/content/llms";
import { getAddedPages } from "@/lib/cms/reader";

export const dynamic = "force-static";
export const revalidate = 3600;

export async function GET() {
  return new Response(llmsText(await getAddedPages()), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
