import { readPhoto } from "@/lib/media-store";
import { PHOTO_FILE } from "@/lib/photo";

/** Uploaded photos, served from the site's own address. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ file: string }> },
): Promise<Response> {
  const { file } = await params;
  const photo = PHOTO_FILE.test(file) ? await readPhoto(file) : null;
  if (!photo) return new Response(null, { status: 404 });
  return new Response(photo, {
    headers: {
      "Content-Type": "image/avif",
      // A file's name never gets other bytes, so every copy may stay a year.
      "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
    },
  });
}
