"use client";

import { Play } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

import type { PhotoProps, SiteImage } from "@/content/images";

type VideoEmbedProps = {
  src: string;
  title: string;
  cover: SiteImage;
  coverProps: PhotoProps;
  sizes: string;
};

/** The button is gone once it is pressed, so the player takes the focus. */
const takeFocus = (player: HTMLIFrameElement | null) => player?.focus();

/**
 * A cover photo until someone presses play. The privacy page promises that
 * nothing loads from YouTube or Vimeo before that.
 */
export function VideoEmbed({
  src,
  title,
  cover,
  coverProps,
  sizes,
}: VideoEmbedProps) {
  const [playing, setPlaying] = useState(false);

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-secondary">
      {playing ? (
        <iframe
          ref={takeFocus}
          src={src}
          title={title}
          allow="autoplay; fullscreen; picture-in-picture"
          // YouTube refuses to play without knowing which site it is on.
          referrerPolicy="strict-origin-when-cross-origin"
          className="absolute inset-0 size-full"
        />
      ) : (
        <button
          type="button"
          aria-label={`Play ${title}`}
          onClick={() => setPlaying(true)}
          className="group/video absolute inset-0 size-full cursor-pointer rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
        >
          <Image
            src={cover.src}
            alt={cover.alt}
            {...coverProps}
            fill
            sizes={sizes}
            className="object-cover"
          />
          <span className="absolute inset-0 m-auto grid size-16 place-items-center rounded-full bg-background text-foreground shadow-sm transition-transform duration-200 ease-editorial group-hover/video:scale-105">
            <Play aria-hidden className="size-6 translate-x-0.5 fill-current" />
          </span>
        </button>
      )}
    </div>
  );
}
