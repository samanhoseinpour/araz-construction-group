import Link from "next/link";
import type { ReactNode } from "react";
import Markdown, { type Components } from "react-markdown";

import { cleanLink } from "@/lib/cms/links";
import { splitParagraphs } from "@/lib/cms/record";

const Heading = ({ children }: { children?: ReactNode }) => (
  <h3 className="text-h3 text-balance text-foreground not-first:pt-3">
    {children}
  </h3>
);

const components: Components = {
  h1: Heading,
  h2: Heading,
  h3: Heading,
  h4: Heading,
  h5: Heading,
  h6: Heading,
  a: ({ href, children }) =>
    href ? (
      <Link
        href={href}
        className="text-foreground underline underline-offset-4 transition-colors hover:text-muted-foreground"
      >
        {children}
      </Link>
    ) : (
      children
    ),
  strong: ({ children }) => (
    <strong className="font-semibold text-foreground">{children}</strong>
  ),
  ul: ({ children }) => (
    <ul className="list-disc space-y-2 pl-5">{children}</ul>
  ),
  ol: ({ children, start }) => (
    <ol start={start} className="list-decimal space-y-2 pl-5">
      {children}
    </ol>
  ),
};

const allowed = ["p", "strong", "em", "a", "ul", "ol", "li"].concat(
  ["h1", "h2", "h3", "h4", "h5", "h6"],
);

/**
 * What the editor's text box holds, drawn on the server. Typed HTML shows up
 * as text, and a link cleanLink refuses is only its words. Every line is a
 * paragraph of its own: Markdown would join two lines typed one below the
 * other, and read an indented one as program code.
 */
export function RichText({ children }: { children: string }) {
  return (
    <div className="max-w-[68ch] space-y-5 leading-relaxed text-muted-foreground">
      <Markdown
        allowedElements={allowed}
        unwrapDisallowed
        urlTransform={cleanLink}
        components={components}
      >
        {splitParagraphs(children).join("\n\n")}
      </Markdown>
    </div>
  );
}
