// Every Pulse form control must be labeled for screen readers, every
// link/button must have an accessible name, and every target="_blank"
// link must carry rel="noopener" (no window.opener hand-off).
// A control counts as labeled when it has aria-label / aria-labelledby,
// a <label for="its-id">, or sits inside a <label> with visible text.
// Placeholder text alone is not a label — it vanishes while typing.
// Audited 2026-12-30: 109 controls, 550 links/buttons, 11 _blank links
// across the 10 Pulse pages, 0 defects. This pins that state; the
// page-structure pin only checks img alt exists, not control naming.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const PAGES = [
  "pulse/index.html", "pulse/home/index.html", "pulse/my-pulse/index.html",
  "pulse/connect/index.html", "pulse/guide.html", "pulse/publish.html",
  "pulse/embed-preview.html", "pulse/tiktok-callback.html",
  "pulse/bring-it-to-life/index.html", "pulse/nova-moment/index.html",
];
const attr = (attrs, name) => {
  const m = attrs.match(new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`, "i"));
  return m ? m[1] : null;
};
const textOf = (html) =>
  html.replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").trim();

for (const page of PAGES) {
  test(`${page}: controls labeled, links named, _blank safe`, () => {
    const html = readFileSync(join(root, page), "utf8");
    const labelFors = new Set(
      [...html.matchAll(/<label\b[^>]*\bfor\s*=\s*"([^"]+)"/gi)].map((m) => m[1]),
    );
    const labelSpans = [...html.matchAll(/<label\b[^>]*>[\s\S]*?<\/label>/gi)]
      .filter((m) => textOf(m[0]).length > 0)
      .map((m) => [m.index, m.index + m[0].length]);

    for (const m of html.matchAll(/<(input|select|textarea)\b([^>]*)>/gi)) {
      const attrs = m[2];
      if (/^(hidden|submit|button|image)$/i.test(attr(attrs, "type") || "")) continue;
      const id = attr(attrs, "id");
      const labeled =
        (attr(attrs, "aria-label") || "").trim().length > 0 ||
        attr(attrs, "aria-labelledby") !== null ||
        (id !== null && labelFors.has(id)) ||
        labelSpans.some(([s, e]) => s <= m.index && m.index < e);
      assert.ok(labeled, `unlabeled ${m[1]}: ${m[0].slice(0, 120)}`);
    }

    for (const m of html.matchAll(/<(a|button)\b([^>]*)>([\s\S]*?)<\/\1>/gi)) {
      const [, , attrs, inner] = m;
      const named =
        (attr(attrs, "aria-label") || "").trim().length > 0 ||
        attr(attrs, "aria-labelledby") !== null ||
        (attr(attrs, "title") || "").trim().length > 0 ||
        textOf(inner).length > 0 ||
        /<img\b[^>]*\balt\s*=\s*"[^"]+"/i.test(inner);
      assert.ok(named, `unnamed ${m[1]}: ${m[0].slice(0, 120)}`);
    }

    for (const m of html.matchAll(/<a\b([^>]*)>/gi)) {
      if (attr(m[1], "target") !== "_blank") continue;
      assert.match(
        attr(m[1], "rel") || "", /\bnoopener\b/,
        `target=_blank without noopener: ${m[0].slice(0, 120)}`,
      );
    }
  });
}
