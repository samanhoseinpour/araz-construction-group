import { MissingPage, notFoundMetadata } from "@/components/site/not-found-page";

export const metadata = notFoundMetadata;

/** Where next.config.ts sends every address no page could have. */
export default function NotHere() {
  return (
    <main>
      <MissingPage />
    </main>
  );
}
