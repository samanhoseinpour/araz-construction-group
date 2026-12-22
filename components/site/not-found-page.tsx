import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Container } from "@/components/layout/container";
import { NotFoundPanel } from "@/components/sections/not-found-panel";

export const notFoundMetadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

/**
 * Every 404 goes without the site frame on purpose: a bare page where the
 * wordmark and the two exits are the only wayfinding. The lockup occupies the
 * same h-16 slot as the real header, so the brand mark holds still when the
 * visitor leaves for a live page. A layout can't tell that the page inside it
 * is missing, so `data-bare` hides the frame (globals.css).
 */
export function NotFoundPage() {
  return (
    <div data-bare className="flex min-h-svh flex-col">
      <header className="h-16">
        <Container className="flex h-full items-center">
          {/* Mirrors the site-header lockup; keep the two in step. */}
          <Link
            href="/"
            className="rounded-sm text-lg font-semibold tracking-tight leading-none text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            aria-label="Araz Construction Group, home"
          >
            <span className="block text-base font-bold leading-none tracking-[0.2em]">
              ARAZ
            </span>
            <span className="mt-1 block text-[9px] font-medium leading-none tracking-[0.42em] opacity-70">
              CONSTRUCTION GROUP
            </span>
          </Link>
        </Container>
      </header>
      {/* overflow-y-clip crops the panel's plumb line at the top of this box,
          which is what makes it hang from beneath the wordmark row. */}
      <div className="flex flex-1 items-center overflow-y-clip">
        <NotFoundPanel />
      </div>
    </div>
  );
}

function Missing(): never {
  notFound();
}

/**
 * What a public page returns for an address nobody made. A bare notFound()
 * makes Next send an empty page that JavaScript fills in later. Inside
 * Suspense it only sets the 404 status, and browsers never draw what is in
 * noscript, so it ends there.
 */
export function MissingPage() {
  return (
    <>
      <NotFoundPage />
      <noscript>
        <Suspense>
          <Missing />
        </Suspense>
      </noscript>
    </>
  );
}
