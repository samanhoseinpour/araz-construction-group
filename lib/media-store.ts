import "server-only";

import { readFile, rm, writeFile } from "node:fs/promises";

import { del, get, put } from "@vercel/blob";

/** The test site keeps its photos in a folder instead of the photo store. */
const folder = process.env.MEDIA_DIR;

export function storeReady(): boolean {
  return Boolean(
    folder || process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN,
  );
}

export async function writePhoto(file: string, bytes: Buffer): Promise<void> {
  if (folder) await writeFile(`${folder}/${file}`, bytes);
  else
    await put(`photos/${file}`, bytes, {
      access: "public",
      contentType: "image/avif",
    });
}

export async function readPhoto(
  file: string,
): Promise<ReadableStream<Uint8Array> | Uint8Array<ArrayBuffer> | null> {
  if (folder)
    return readFile(/* turbopackIgnore: true */ `${folder}/${file}`).catch(
      () => null,
    );
  if (!storeReady()) return null;
  return (await get(`photos/${file}`, { access: "public" }))?.stream ?? null;
}

export async function removePhoto(file: string): Promise<void> {
  if (folder) await rm(`${folder}/${file}`, { force: true });
  else await del(`photos/${file}`);
}
