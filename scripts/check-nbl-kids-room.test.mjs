import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";

const read = p => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const room = "https://kidz.newbeansland.org/kids-learn.html";

// Classroom lessons, privacy, coloring and PDFs are tested in FounderNBL/NBL-Kidz.
test("approved homepage card opens the canonical Kidz root", () => {
  const cards = [...read("index.html").matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/gi)]
    .map(match => match[0]).filter(card => card.includes("NBL Kidz official world card"));
  assert.equal(cards.length, 1);
  assert.match(cards[0], /href="https:\/\/kidz\.newbeansland\.org\/"/);
  assert.match(cards[0], /NBL_Kidz_Worldcard\.png\?v=c0964f97/);
  assert.ok(read("nbl-kids.html").includes('href="' + room + '"'));
});

test("legacy bookmark preserves fragments without forwarding search data", () => {
  const script = read("scripts/nbl-kidz-doorway.js");
  for (const hash of ["", "#color", "#reading-lab", "#//untrusted.invalid/"]) {
    const sent = [];
    const location = {hash, search:"?do-not-forward=1", replace: value => sent.push(value)};
    runInNewContext(script, {URL, location});
    assert.deepEqual(sent, [room + hash]);
  }
});

test("legacy doorway has accessible script-free choices and no collection", () => {
  const html = read("kids-learn.html");
  assert.ok(html.includes('href="' + room + '">Learning Room'));
  assert.ok(html.includes('href="' + room + '#color">Coloring'));
  assert.match(html, /connect-src 'none'/);
  assert.match(html, /content="no-referrer"/);
  assert.match(html, /<script src="\/scripts\/nbl-kidz-doorway\.js" defer><\/script>/);
  assert.doesNotMatch(html, /<iframe|<form|<script[^>]*src="https?:|http-equiv="refresh"/i);
  assert.doesNotMatch(read("scripts/nbl-kidz-doorway.js"), /fetch\(|localStorage|sessionStorage|XMLHttpRequest|document\.cookie/);
  assert.match(read("customer-bank.html"), /Family management/);
});
