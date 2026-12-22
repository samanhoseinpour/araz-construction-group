import type { Metadata } from "next";

import { PhotoLibrary } from "@/components/admin/photos/photo-library";
import { adminPhotos } from "@/content/admin";
import { sitePhotos } from "@/content/site-photos";
import { requireAdmin } from "@/lib/admin-guard";
import { listPhotos } from "@/lib/db/media";
import { storeReady } from "@/lib/media-store";

export const metadata: Metadata = { title: "Photos" };

export default async function PhotosPage() {
  await requireAdmin();
  const photos = await listPhotos();

  return (
    <div>
      <h1 className="text-h2">{adminPhotos.title}</h1>
      <p className="mt-3 max-w-prose text-muted-foreground">
        {adminPhotos.lead}
      </p>
      <PhotoLibrary
        ready={storeReady()}
        uploaded={photos.map(
          ({ file, alt, bytes, width, height, usedOn, inHistory }) => ({
            src: `/media/${file}`,
            uploaded: true,
            file,
            alt,
            bytes,
            width,
            height,
            inHistory,
            usedOn: usedOn.map(({ title, deleted }) =>
              deleted ? `${title} ${adminPhotos.deletedPage}` : title,
            ),
          }),
        )}
        site={sitePhotos()}
      />
    </div>
  );
}
