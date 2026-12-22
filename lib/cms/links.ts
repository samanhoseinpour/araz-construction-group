import { site } from "@/lib/site";

import type { LinkValue } from "./fields";

const ownHost = new URL(site.url).hostname;

/** What someone typed as a link the site may store, or null when it may not. */
export function cleanLink(typed: string): string | null {
  const text = typed.trim();
  // Browsers drop tabs and new lines and read "\" as "/", so either one can
  // hide another address behind a harmless-looking start.
  if (/[\u0000-\u001f\u007f\\]/.test(text)) return null;
  if (/^#\S+$/.test(text) || /^\/(?!\/)\S*$/.test(text)) return text;

  const phone = /^(?:tel:)?\s*(\+?)([\d\s().-]+)$/i.exec(text);
  if (phone) {
    const digits = phone[2].replace(/\D/g, "");
    if (phone[1]) return digits.length >= 7 ? `tel:+${digits}` : null;
    if (digits.length === 10) return `tel:+1${digits}`;
    return /^1\d{10}$/.test(digits) ? `tel:+${digits}` : null;
  }

  const mail = /^(?:mailto:)?([^\s@:/?#]+@[^\s@:/?#]+\.[^\s@:/]+)$/i.exec(text);
  if (mail) return `mailto:${mail[1]}`;

  const bare = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(?=[/?#]|$)/i.test(text);
  // An address with a port of its own rarely answers on https as well.
  const web = text.replace(/^http:\/\/(?![^/]*:)/i, "https://");
  if (!bare && !/^https:/i.test(web)) return null;
  let url: URL;
  try {
    url = new URL(bare ? `https://${text}` : web);
  } catch {
    return null;
  }
  if (url.hostname.replace(/^www\./, "") !== ownHost) return url.href;
  return cleanLink(url.pathname + url.search + url.hash);
}

/** A link as visitors get it, or nothing while either half is missing. */
export function shownLink(link: LinkValue): LinkValue | undefined {
  const href = cleanLink(link.href);
  return link.label.trim() && href ? { label: link.label, href } : undefined;
}

export type Video = {
  provider: "youtube" | "vimeo";
  id: string;
  /** Unlisted Vimeo videos only play with it. */
  key?: string;
};

export function parseVideo(typed: string): Video | null {
  let url: URL;
  try {
    const text = typed.trim();
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www|m)\./, "");
  const [first = "", second = "", third = ""] = url.pathname.slice(1).split("/");

  let id: string | null = null;
  if (host === "youtu.be") id = first;
  else if (host === "youtube.com" || host === "youtube-nocookie.com")
    id = /^(shorts|embed|live)$/.test(first)
      ? second
      : url.searchParams.get("v");
  if (id !== null)
    return /^[\w-]{11}$/.test(id) ? { provider: "youtube", id } : null;

  const player = host === "player.vimeo.com" && first === "video";
  if (!player && host !== "vimeo.com") return null;
  id = player ? second : first;
  const key = url.searchParams.get("h") ?? (player ? third : second);
  if (!/^\d+$/.test(id)) return null;
  return /^[0-9a-z]+$/i.test(key)
    ? { provider: "vimeo", id, key }
    : { provider: "vimeo", id };
}

export function videoEmbedUrl({ provider, id, key }: Video): string {
  if (provider === "youtube")
    return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1`;
  const unlisted = key ? `&h=${key}` : "";
  return `https://player.vimeo.com/video/${id}?autoplay=1&dnt=1${unlisted}`;
}
