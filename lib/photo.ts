import { randomBytes } from "node:crypto";

import { slugOf } from "./cms/address";

export type PhotoRefusal =
  | "heic"
  | "unreadable"
  | "tooDetailed"
  | "tooBig"
  | "noStore";

export const PHOTO_FILE = /^[a-z0-9-]{1,60}-[0-9a-f]{8}\.avif$/;

export function photoName(original: string): string {
  const words = slugOf(original.replace(/\.[^.]*$/, ""), 40) || "photo";
  return `${words}-${randomBytes(4).toString("hex")}.avif`;
}

const SIZES = [1600, 1360, 1200];

/**
 * Ends where scripts/optimize-images.mjs would, in fewer tries: narrower until
 * the lowest quality fits, then up in quality while it still does.
 */
export async function encodePhoto(
  input: Buffer,
  maxBytes = 150 * 1024,
): Promise<
  | { bytes: Buffer; width: number; height: number; blurData: string }
  | { refused: PhotoRefusal }
> {
  // Loaded here because serving a photo needs this file but not sharp.
  const { default: sharp } = await import("sharp");
  const encode = (size: number, quality: number) =>
    // Some phones write files that sharp's default setting calls broken.
    sharp(input, { failOn: "error" })
      .autoOrient()
      .resize({ width: size, height: size, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#fff" })
      .keepIccProfile()
      // 4, the default, takes four times the work for files 3% smaller.
      .avif({ quality, effort: 3 })
      .toBuffer({ resolveWithObject: true });

  try {
    let step = 0;
    let best = await encode(SIZES[step], 48);
    while (best.data.length > maxBytes && step < 2) {
      const fits = SIZES[step] * Math.sqrt(maxBytes / best.data.length);
      step = step === 0 && fits < 1300 ? 2 : step + 1;
      best = await encode(SIZES[step], 48);
    }
    if (best.data.length > maxBytes) return { refused: "tooDetailed" };
    for (const quality of [50, 54, 58]) {
      const better = await encode(SIZES[step], quality);
      if (better.data.length > maxBytes) break;
      best = better;
    }
    const blur = await sharp(best.data)
      .resize({ width: 16 })
      .jpeg({ quality: 40 })
      .toBuffer();
    return {
      bytes: best.data,
      width: best.info.width,
      height: best.info.height,
      blurData: `data:image/jpeg;base64,${blur.toString("base64")}`,
    };
  } catch {
    const kind = input.toString("latin1", 4, 12);
    return {
      refused: /^ftyp(hei|hev|mif1|msf1)/.test(kind) ? "heic" : "unreadable",
    };
  }
}
