import assert from "node:assert/strict";
import { test } from "node:test";

import sharp from "sharp";

import { encodePhoto, PHOTO_FILE, photoName } from "./photo";

type Encoded = Extract<Awaited<ReturnType<typeof encodePhoto>>, { bytes: Buffer }>;

function ok(result: Awaited<ReturnType<typeof encodePhoto>>): Encoded {
  assert.ok("bytes" in result, JSON.stringify(result));
  return result;
}

/** A camera-sized copy of a site photo. */
const house = (width: number) =>
  sharp("public/images/services/service-single-family-house.avif")
    .resize({ width })
    .jpeg({ quality: 92 })
    .toBuffer();

test("fits the size limit, narrower when it has to be", async () => {
  const photo = ok(await encodePhoto(await house(3000)));
  assert.ok(photo.bytes.length <= 153_600);
  assert.equal(photo.width, 1600);
  assert.equal((await sharp(photo.bytes).metadata()).format, "heif");
  assert.match(photo.blurData, /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{20,}$/);

  const narrower = ok(await encodePhoto(await house(3000), 100_000));
  assert.ok(narrower.bytes.length <= 100_000);
  assert.equal(narrower.width, 1360);
});

/** Processor time, so that other work on the computer doesn't count. */
async function cost(work: () => Promise<unknown>) {
  const start = process.cpuUsage();
  await work();
  const { user, system } = process.cpuUsage(start);
  return user + system;
}

test("takes less work than two slow, thorough tries", async () => {
  const photo = await house(3000);
  const thorough = await cost(() =>
    sharp(photo).resize(1600).avif({ quality: 48, effort: 4 }).toBuffer(),
  );
  const all = await cost(() => encodePhoto(photo));
  assert.ok(all < 2 * thorough, `${(all / thorough).toFixed(1)} times`);
});

test("refuses a photo that can't fit", async () => {
  assert.deepEqual(await encodePhoto(await house(3000), 70_000), {
    refused: "tooDetailed",
  });
});

test("turns sideways phone photos upright and drops where they were taken", async () => {
  const sideways = await sharp({
    create: { width: 400, height: 200, channels: 3, background: "#888" },
  })
    .jpeg()
    .withMetadata({
      orientation: 6,
      exif: { IFD3: { GPSLatitudeRef: "N", GPSLatitude: "33/1 41/1 0/1" } },
    })
    .toBuffer();
  assert.ok((await sharp(sideways).metadata()).exif, "the test photo has them");
  const photo = ok(await encodePhoto(sideways));
  assert.deepEqual([photo.width, photo.height], [200, 400]);
  assert.equal((await sharp(photo.bytes).metadata()).exif, undefined);
});

test("never enlarges", async () => {
  assert.equal(ok(await encodePhoto(await house(640))).width, 640);
});

test("gives see-through pictures a white background", async () => {
  const clear = await sharp({
    create: {
      width: 40,
      height: 40,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .png()
    .toBuffer();
  const { channels } = await sharp(ok(await encodePhoto(clear)).bytes).stats();
  assert.equal(channels.length, 3);
  assert.ok(channels.every(({ mean }) => mean > 250));
});

test("opens the slightly odd files some phones write", async () => {
  const odd = await house(400);
  const scan = odd.indexOf(Buffer.from([0xff, 0xda]));
  odd[scan + 2 + odd.readUInt16BE(scan + 2) - 2] = 0; // the scan's last band
  assert.equal(ok(await encodePhoto(odd)).width, 400);
});

test("says why a file can't be used", async () => {
  assert.deepEqual(
    await encodePhoto(Buffer.from("\0\0\0\x18ftypheic\0\0\0\0")),
    { refused: "heic" },
  );
  const cutOff = (await house(400)).subarray(0, 9000);
  for (const file of [Buffer.from("hello"), Buffer.alloc(0), cutOff])
    assert.deepEqual(await encodePhoto(file), { refused: "unreadable" });
});

test("makes tidy file names", () => {
  assert.match(photoName("IMG_1234 (Ärea).JPG"), /^img-1234-area-[0-9a-f]{8}\.avif$/);
  assert.match(photoName("工地.png"), /^photo-[0-9a-f]{8}\.avif$/);
  assert.match(photoName(`${"long ".repeat(40)}.png`), PHOTO_FILE);
  for (const file of ["../secret", "a.avif", "A-00000000.avif", "x-00000000.png"])
    assert.doesNotMatch(file, PHOTO_FILE);
});
