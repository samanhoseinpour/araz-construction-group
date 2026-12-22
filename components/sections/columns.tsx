import Image from "next/image";
import Link from "next/link";

import { ArrowLink } from "@/components/layout/arrow-link";
import { Container } from "@/components/layout/container";
import { Section } from "@/components/layout/section";
import { LazyVideo } from "@/components/sections/lazy-interactive";
import { RichText } from "@/components/sections/rich-text";
import { Button } from "@/components/ui/button";
import { photoProps } from "@/content/blur";
import { parseVideo, shownLink, videoEmbedUrl } from "@/lib/cms/links";
import type { Block, SectionProps } from "@/lib/cms/sections";
import { cn } from "@/lib/utils";

/** `widths` is each column's share of the page in percent, from lg up. */
const layouts = {
  one: { grid: "", widths: [100] },
  equal: { grid: "lg:grid-cols-2", widths: [50, 50] },
  wideLeft: { grid: "lg:grid-cols-3", widths: [66, 33] },
  wideRight: { grid: "lg:grid-cols-3", widths: [33, 66] },
  three: { grid: "md:grid-cols-3", widths: [33, 33, 33] },
  four: { grid: "sm:grid-cols-2 lg:grid-cols-4", widths: [25, 25, 25, 25] },
};
const spacings = { normal: "default", tight: "sm", roomy: "lg" } as const;
const shapes = {
  wide: "aspect-16/9",
  square: "aspect-square",
  tall: "aspect-3/4",
};

/** The one section he arranges himself. Columns stack on phones, in order. */
export function Columns({
  layout,
  tone,
  spacing,
  ...columns
}: SectionProps<"columns">) {
  const { grid, widths } = layouts[layout];
  const filled = [
    columns.column1,
    columns.column2,
    columns.column3,
    columns.column4,
  ];

  return (
    <Section
      size={spacings[spacing]}
      surface={tone === "tinted" ? "muted" : "default"}
      className={cn(tone === "dark" && "dark bg-background text-foreground")}
    >
      <Container
        className={cn("grid grid-cols-1 gap-x-8 gap-y-14 lg:gap-x-16", grid)}
      >
        {widths.map((width, i) => (
          <div
            key={i}
            className={cn(
              // An empty column holds its place beside the others only.
              "flex flex-col items-start gap-8 max-lg:empty:hidden",
              width === 66 && "lg:col-span-2",
            )}
          >
            {filled[i].map((block) => (
              <BlockView key={block.id} block={block} width={width} />
            ))}
          </div>
        ))}
      </Container>
    </Section>
  );
}

function BlockView({ block, width }: { block: Block; width: number }) {
  const sizes = `(min-width: 1024px) ${width}vw, 100vw`;

  switch (block.type) {
    case "heading":
      return (
        <h2
          className={cn(
            "max-w-3xl text-balance",
            width < 50 ? "text-h3" : "text-h2",
          )}
        >
          {block.props.text}
        </h2>
      );
    case "text":
      return <RichText>{block.props.body}</RichText>;
    case "photo": {
      const { photo, shape, caption } = block.props;
      return (
        photo && (
          <figure className="w-full">
            <div
              className={cn(
                "relative overflow-hidden rounded-2xl bg-secondary",
                shapes[shape],
              )}
            >
              <Image
                src={photo.src}
                alt={photo.alt}
                {...photoProps(photo)}
                fill
                sizes={sizes}
                className="object-cover"
              />
            </div>
            {caption && (
              <figcaption className="mt-3 text-sm text-muted-foreground">
                {caption}
              </figcaption>
            )}
          </figure>
        )
      );
    }
    case "button": {
      const link = shownLink(block.props.link);
      if (!link) return null;
      if (block.props.style === "arrow")
        return <ArrowLink href={link.href}>{link.label}</ArrowLink>;
      return (
        <Button
          size="xl"
          variant={block.props.style === "solid" ? "brand" : "outline"}
          render={<Link href={link.href} />}
          nativeButton={false}
        >
          {link.label}
        </Button>
      );
    }
    case "video": {
      const { url, title, cover } = block.props;
      const video = parseVideo(url);
      return (
        video &&
        cover && (
          <LazyVideo
            src={videoEmbedUrl(video)}
            title={title}
            cover={{ src: cover.src, alt: cover.alt }}
            coverProps={photoProps(cover)}
            sizes={sizes}
          />
        )
      );
    }
    default:
      return null; // a kind from a later release
  }
}
