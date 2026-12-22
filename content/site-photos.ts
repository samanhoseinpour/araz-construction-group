import { siteImages, type SiteImage } from "./images";
import { deliveryModel, services } from "./services";

/** A photo the client can choose, uploaded or already on the site. */
export type LibraryPhoto = {
  src: string;
  alt: string;
  blurData?: string;
  width?: number;
  uploaded: boolean;
};

/** The photos that came with the site. Team portraits stay on the roster. */
export function sitePhotos(): LibraryPhoto[] {
  const photos: SiteImage[] = [
    ...Object.values(siteImages).flat(),
    ...services.flatMap(({ image, rowImages }) => [image, ...rowImages]),
    deliveryModel.image,
  ];
  return photos
    .filter(({ src }, i) => photos.findIndex((p) => p.src === src) === i)
    .map(({ src, alt }) => ({ src, alt, uploaded: false }));
}
