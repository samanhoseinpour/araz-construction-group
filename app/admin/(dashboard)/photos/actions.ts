"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireAdmin } from "@/lib/admin-guard";
import { cleanText } from "@/lib/cms/record";
import { deletePhoto, describePhoto } from "@/lib/db/media";
import { removePhoto } from "@/lib/media-store";
import { PHOTO_FILE } from "@/lib/photo";

// Server actions are plain POST endpoints: every one re-verifies the
// session first (house rule; see lib/admin-guard.ts).

const fileSchema = z.string().regex(PHOTO_FILE);
const altSchema = z
  .string()
  .transform((text) => cleanText(text).trim())
  .pipe(z.string().max(300));

export async function describePhotoAction(
  file: string,
  alt: string,
): Promise<void> {
  await requireAdmin();
  await describePhoto(fileSchema.parse(file), altSchema.parse(alt));
  revalidatePath("/admin/photos");
}

/** False when something still uses the photo, so it stays. */
export async function deletePhotoAction(file: string): Promise<boolean> {
  await requireAdmin();
  const name = fileSchema.parse(file);
  // Row first: if the file then fails, all that is left is an unused file.
  const deleted = await deletePhoto(name);
  if (deleted) await removePhoto(name);
  revalidatePath("/admin/photos");
  return deleted;
}
