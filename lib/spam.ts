import { site } from "./site";

// Pitch tools paste the target's web address into the text or wear it as a
// sender domain. A real mailbox (@ before) or a page link (/ after) passes.
const host = new URL(site.url).hostname.replaceAll(".", "\\.");
const OWN_ADDRESS = new RegExp(`(?<!@)\\b${host}(?!/\\w)`, "i");

// Wording common in sales pitches. SEO is case-sensitive: Seo is a surname.
const PITCH = [
  /\bSEO\b/,
  /\b(?:back-?links?|guest posts?|do-?follow|search index|unsubscribe)\b/i,
  /\b(?:website|organic|web) traffic\b/i,
  /\b(?:explainer|promo(?:tional)?) videos?\b/i,
  /\b(?:web ?site re-?design|re-?design(?:ing)? your web ?site)\b/i,
  /\bquantity take-?offs?\b/i,
];

/**
 * Whether an enquiry reads like a scripted sales pitch. One sign is not
 * enough: real clients name this site and ask for takeoffs. Only a sender
 * domain imitating ours counts alone. A match holds the message in the
 * admin's Spam tab, so a wrong guess costs a delay and never a lead.
 */
export function looksLikeSpam(
  enquiry: { email: string; services?: string[]; message?: string },
  typeCount: number,
): boolean {
  if (OWN_ADDRESS.test(enquiry.email)) return true;
  const message = enquiry.message ?? "";
  const signs = [
    enquiry.services?.length === typeCount,
    OWN_ADDRESS.test(message),
    PITCH.some((pattern) => pattern.test(message)),
  ];
  return signs.filter(Boolean).length > 1;
}
