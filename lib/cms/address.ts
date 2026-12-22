import { adminAddress } from "@/content/admin";

export type PageStart = "blank" | "service" | "city";

export type AddressContext = {
  /** Live addresses of every other page. */
  taken: readonly string[];
  divisions: readonly string[];
};

const MAX_ADDRESS = 120;
const ADDRESS = /^(\/[a-z0-9]+(-[a-z0-9]+)*){1,3}$/;

/** Everything below these belongs to the site itself. */
const RESERVED_TREES = new Set([
  "admin",
  "api",
  "og",
  "media",
  "preview",
  "projects",
  "news",
  "styleguide",
  "not-here",
  "index",
  "404",
  "500",
]);

/** These have a page of their own, but the addresses below them are free. */
const RESERVED_PAGES = new Set([
  "/about",
  "/accessibility",
  "/careers",
  "/contact",
  "/faq",
  "/licenses",
  "/privacy",
  "/services",
  "/sitemap",
  "/terms",
]);

export function isAddress(path: string): boolean {
  return path.length <= MAX_ADDRESS && ADDRESS.test(path);
}

export function addressProblem(
  path: string,
  { taken, divisions }: AddressContext,
): string | null {
  if (!isAddress(path)) return adminAddress.shape;
  const [first, second, third] = path.slice(1).split("/");
  if (RESERVED_TREES.has(first) || RESERVED_PAGES.has(path))
    return adminAddress.reserved;
  if (first === "services" && !third) return adminAddress.divisionLevel;
  if (first === "services" && !divisions.includes(second))
    return adminAddress.noDivision;
  if (taken.includes(path)) return adminAddress.taken;
  return null;
}

/** Lowercase words and hyphens, for addresses and file names. */
export function slugOf(text: string, max: number): string {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, max)
    .replace(/^-+|-+$/g, "");
}

/** What someone typed, as an address: "Areas/Irvine CA" is /areas/irvine-ca. */
export function tidyAddress(typed: string): string {
  const parts = typed.split("/").map((part) => slugOf(part, MAX_ADDRESS));
  return `/${parts.filter(Boolean).join("/")}`;
}

export function suggestAddress(
  title: string,
  start: PageStart,
  context: AddressContext & { division?: string },
): string {
  const { division = "" } = context;
  const slug = slugOf(title, 60) || "page";
  let parent = "";
  if (start === "city") parent = "/areas";
  else if (start === "service" && context.divisions.includes(division))
    parent = `/services/${division}`;
  for (let n = 1; ; n++) {
    const path = `${parent}/${slug}${n > 1 ? `-${n}` : ""}`;
    if (!addressProblem(path, context)) return path;
  }
}

export function pageKind(path: string): "service" | "area" | "page" {
  if (path.startsWith("/services/")) return "service";
  return path === "/areas" || path.startsWith("/areas/") ? "area" : "page";
}
