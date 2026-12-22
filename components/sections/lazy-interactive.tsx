"use client";

import dynamic from "next/dynamic";

// Split off like team-marquee-lazy: one route serves every page made in the
// editor, so without this each of them would load the code of all three.
export const LazyGallery = dynamic(() =>
  import("./gallery-lightbox").then((mod) => mod.GalleryLightbox),
);
export const LazyCompare = dynamic(() =>
  import("./compare-slider").then((mod) => mod.CompareSlider),
);
export const LazyVideo = dynamic(() =>
  import("./video-embed").then((mod) => mod.VideoEmbed),
);
