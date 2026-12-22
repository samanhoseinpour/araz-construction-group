import { LazyGallery } from "@/components/sections/lazy-interactive";
import { photoProps } from "@/content/blur";
import type { SiteImage } from "@/content/images";

type ProjectGalleryProps = {
  images: SiteImage[];
};

/**
 * Server shell for the project photo grid. The grid itself moved into the
 * GalleryLightbox client leaf when every photo became a full-screen viewer
 * trigger; keeping this section means pages still import a server component
 * and the client boundary stays at the leaf — the compare-gallery pattern.
 * Blur-ups resolve here so the leaf never touches the server-only map.
 */
export function ProjectGallery({ images }: ProjectGalleryProps) {
  return (
    <LazyGallery
      images={images.map((image) => ({
        src: image.src,
        alt: image.alt,
        blur: photoProps(image),
      }))}
    />
  );
}
