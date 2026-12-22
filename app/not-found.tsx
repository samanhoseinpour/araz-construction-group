import { NotFoundPage, notFoundMetadata } from "@/components/site/not-found-page";

export const metadata = notFoundMetadata;

/** Outside the site frame there is no main yet, so this one brings its own. */
export default function NotFound() {
  return (
    <main>
      <NotFoundPage />
    </main>
  );
}
