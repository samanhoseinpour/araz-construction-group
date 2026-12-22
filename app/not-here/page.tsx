import { notFound } from "next/navigation";

/** Where next.config.ts sends every address no page could have. */
export default function NotHere(): never {
  notFound();
}
