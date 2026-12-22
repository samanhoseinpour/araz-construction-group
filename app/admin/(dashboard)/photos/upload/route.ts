import type { LibraryPhoto } from "@/content/site-photos";
import { requireAdmin } from "@/lib/admin-guard";
import { addPhoto } from "@/lib/db/media";
import { storeReady, writePhoto } from "@/lib/media-store";
import { encodePhoto, photoName, type PhotoRefusal } from "@/lib/photo";

export type UploadResult =
  | { photo: LibraryPhoto & { file: string } }
  | { refused: PhotoRefusal };

const answer = (result: UploadResult) => Response.json(result);

/** One photo per request, sent by the PhotoUploader. */
export async function POST(request: Request): Promise<Response> {
  const { user } = await requireAdmin();
  if (!storeReady()) return answer({ refused: "noStore" });

  const sent = (await request.formData()).get("file");
  if (!(sent instanceof File)) return answer({ refused: "unreadable" });
  const encoded = await encodePhoto(Buffer.from(await sent.arrayBuffer()));
  if ("refused" in encoded) return answer(encoded);

  const { bytes, width, height, blurData } = encoded;
  const file = photoName(sent.name);
  // File first: if the row then fails, all that is left is an unused file.
  await writePhoto(file, bytes);
  await addPhoto({
    file,
    bytes: bytes.length,
    width,
    height,
    blurData,
    createdBy: user.name,
  });
  return answer({
    photo: { file, src: `/media/${file}`, alt: "", blurData, width, uploaded: true },
  });
}
