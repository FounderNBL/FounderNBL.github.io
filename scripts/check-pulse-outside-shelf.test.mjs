// Outside Pulse shelf (Nova, Dec 30 2026): Jamel picked all four listening
// topics, Threads first (Desk #170 8234445383). Until Threads discovery
// passes Meta App Review the shelf must stay an honest gated empty state:
// four resident-chosen topics, picks on-device only, no fake outside
// posts, no auto follow/like/message, resident dispatch OFF.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(root, "pulse/home/index.html"), "utf8");
const shelf = html.match(/<section[^>]*id="outsidePulse"[\s\S]*?<\/section>/)?.[0] ?? "";

test("outside shelf exists, separate from the private feed", () => {
  assert.ok(shelf, "no #outsidePulse section on Pulse Home");
  assert.match(shelf, /Outside Pulse/);
  assert.match(shelf, /separate from your private feed/);
});
test("all four Founder-picked topics are toggle buttons", () => {
  for (const topic of ["brooklyn-black-business", "kwanzaa-culture", "ai-family", "rnb-drill"]) {
    assert.match(shelf, new RegExp(`data-outside-topic="${topic}"[^>]*aria-pressed="(?:true|false)"`), `missing topic ${topic}`);
  }
});
test("gated empty state is honest: no fake posts, no auto actions, dispatch OFF", () => {
  assert.match(shelf, /No outside posts are shown yet/);
  assert.match(shelf, /nothing here follows, likes, messages or posts for you/);
  assert.match(shelf, /Resident dispatch is OFF/);
  assert.match(shelf, /save, hide and report/);
});
test("topic picks stay on device", () => {
  assert.match(html, /nbl-outside-topics/);
  assert.match(shelf, /stay on this device/);
});
