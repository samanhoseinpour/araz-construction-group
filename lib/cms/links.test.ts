import assert from "node:assert/strict";
import { test } from "node:test";

import { site } from "../site";
import { cleanLink, parseVideo, videoEmbedUrl } from "./links";

test("turns what people type into a working link", () => {
  for (const [typed, link] of [
    ["/contact?service=x", "/contact?service=x"],
    ["#steps", "#steps"],
    [" example.com ", "https://example.com/"],
    ["www.example.com/x", "https://www.example.com/x"],
    ["http://example.com/a?b=c#d", "https://example.com/a?b=c#d"],
    [`${site.url}/about`, "/about"],
    [`${site.url.replace("https:", "http:")}/about`, "/about"],
    [new URL(site.url).hostname, "/"],
    ["office@example.com", "mailto:office@example.com"],
    ["(213) 555-0100", "tel:+12135550100"],
    ["1 213 555 0100", "tel:+12135550100"],
    ["tel:+12135550100", "tel:+12135550100"],
  ])
    assert.equal(cleanLink(typed), link, typed);
});

test("refuses anything that could run or leave quietly", () => {
  for (const bad of [
    "",
    "contact",
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "java\nscript:alert(1)",
    "data:text/html,x",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    `${site.url}//evil.example`,
    "http:javascript:alert(1)",
    "http://example.com:8080/x",
    "http://user\\@evil.example",
  ])
    assert.equal(cleanLink(bad), null, JSON.stringify(bad));
});

test("reads YouTube and Vimeo links", () => {
  for (const link of [
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s",
    "https://youtu.be/dQw4w9WgXcQ?si=a",
    "https://m.youtube.com/shorts/dQw4w9WgXcQ",
    "youtube.com/watch?v=dQw4w9WgXcQ",
  ])
    assert.equal(
      videoEmbedUrl(parseVideo(link)!),
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1",
    );
  for (const link of [
    "https://vimeo.com/76979871/abc123",
    "https://player.vimeo.com/video/76979871?h=abc123",
  ])
    assert.equal(
      videoEmbedUrl(parseVideo(link)!),
      "https://player.vimeo.com/video/76979871?autoplay=1&dnt=1&h=abc123",
    );
  for (const bad of [
    "https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ",
    "https://www.youtube.com/@channel",
    "https://vimeo.com/about",
    "hello",
  ])
    assert.equal(parseVideo(bad), null, bad);
});
