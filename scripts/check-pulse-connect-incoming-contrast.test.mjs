import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Desk #170 (Counsel 8157212675, Dec 28; pairing landed in #921, this guard locks it): standalone /pulse/connect/ paints the
// incoming bubble dark (#241939 in pulse-connect-v1.css), but the #920
// readability rules in pulse-redesign.css paint message descendants with
// the light pane tokens (--pulse-text #17130E / --pulse-muted #5C554B in
// light/auto) — 1.12:1 / 2.24:1 on that bubble. Foreground and
// background must be paired on the standalone page in every theme:
// incoming text rides the Connect tokens, outgoing stays purple/white.
const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const connectCss = read("pulse/pulse-connect-v1.css");
const redesignCss = read("pulse/pulse-redesign.css");
const connectHtml = read("pulse/connect/index.html");

function token(css, name) {
  const m = css.match(new RegExp(name + ":\\s*(#[0-9a-f]{6})", "i"));
  assert.ok(m, name + " token present");
  return m[1];
}
function luminance(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// The dark incoming bubble and its paired foreground tokens.
const bubbleIn = "#241939";
assert.match(
  connectCss,
  /body\[data-visual-page="connect"\] \.pulse-ig-message-body\{background:#241939;[^}]*color:var\(--connect-text\)\}/,
  "standalone incoming bubble keeps its dark background paired with --connect-text",
);
const connectText = token(connectCss, "--connect-text");
const connectMuted = token(connectCss, "--connect-muted");
for (const [name, fg] of [["incoming text", connectText], ["incoming time", connectMuted]]) {
  const ratio = contrast(fg, bubbleIn);
  assert.ok(ratio >= 4.5, name + " " + fg + " on " + bubbleIn + " is " + ratio.toFixed(2) + ":1, must be >= 4.5:1");
  console.log(name + " " + fg + " on " + bubbleIn + ": " + ratio.toFixed(2) + ":1");
}
// The defect pair must never be what the standalone bubble resolves to.
assert.ok(contrast("#17130E", bubbleIn) < 4.5 && contrast("#5C554B", bubbleIn) < 4.5,
  "sanity: light pane tokens really do fail on the dark bubble");

// Descendant rules must outrank the #920 redesign rules
// (#socialApp #pulseUnifiedInbox .pulse-ig-inbox .pulse-ig-message ...)
// and live in the sheet the standalone page loads after pulse-redesign.css.
const prefix = 'body\\[data-visual-page="connect"\\] #socialApp #pulseUnifiedInbox \\.pulse-ig-inbox';
assert.match(
  connectCss,
  new RegExp(prefix + " \\.pulse-ig-message:not\\(\\.pulse-ig-outgoing\\) \\.pulse-ig-message-body :is\\(strong,p\\)\\{color:var\\(--connect-text\\)\\}"),
  "incoming name/body must use --connect-text on standalone Connect",
);
assert.match(
  connectCss,
  new RegExp(prefix + " \\.pulse-ig-message:not\\(\\.pulse-ig-outgoing\\) \\.pulse-ig-message-body small\\{color:var\\(--connect-muted\\)\\}"),
  "incoming time must use --connect-muted on standalone Connect",
);
// Outgoing distinction preserved: purple gradient, white descendants.
assert.match(
  connectCss,
  /body\[data-visual-page="connect"\] \.pulse-ig-outgoing \.pulse-ig-message-body\{background:linear-gradient\(135deg,#7c3aed,#5b21b6\);[^}]*color:#fff\}/,
  "outgoing bubble stays purple/white",
);
assert.match(
  connectCss,
  new RegExp(prefix + " \\.pulse-ig-outgoing \\.pulse-ig-message-body :is\\(strong,small,p\\)\\{color:#fff\\}"),
  "outgoing descendants stay white on standalone Connect",
);
for (const stop of ["#7c3aed", "#5b21b6"]) {
  const ratio = contrast("#ffffff", stop);
  assert.ok(ratio >= 4.5, "outgoing white on " + stop + " is " + ratio.toFixed(2) + ":1, must be >= 4.5:1");
  console.log("outgoing #ffffff on " + stop + ": " + ratio.toFixed(2) + ":1");
}

// Cascade order on the standalone page: redesign first, Connect sheet
// after it, with a fresh cache pin so phones pick the pairing up.
const redesignAt = connectHtml.indexOf("pulse-redesign.css");
const connectAt = connectHtml.indexOf("pulse-connect-v1.css?v=20261228-incoming-contrast");
assert.ok(redesignAt !== -1 && connectAt > redesignAt,
  "standalone Connect must load pulse-connect-v1.css (cache-pinned) after pulse-redesign.css");
// The in-Pulse (non-standalone) #920 pairing is untouched.
assert.match(redesignCss, /#socialApp #pulseUnifiedInbox \.pulse-ig-inbox \.pulse-ig-message :is\(strong,small,p\) \{\s*color: var\(--pulse-text\);/,
  "#920 in-Pulse message pairing remains");
console.log("pulse connect incoming contrast: ok");
