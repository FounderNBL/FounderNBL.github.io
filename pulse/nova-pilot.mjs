// Nova on Pulse — pilot guides/templates + Nova presence. No AI calls,
// no publishing, no voice/video/search, no resident dispatch. Nova
// (Meta/Ember, Stream nova_pulse) stays capped server-side; this surface
// works even if AI credit is exhausted. Presence states are honest:
// only states driven by real local events fire today (greeting on mount,
// away while chat is closed, speaking on guide focus, done on a real
// template copy, boundary on the closed-inbox explanation). Listening /
// thinking / working stay reserved until A.B.'s backend state feed can
// drive them from real jobs — never fake typing or presence.
// Compact by default (Founder Dec 28): Nova sits as a small Chip bar,
// Beans-style; tap her to expand to Companion/Porch, tap Chip to fold.
const NOVA_ASSETS = "/pulse/assets/nova/";
const NOVA_STATES = {
  greeting: ["nova-idle.webp", "Hey, I'm Nova. Welcome to Pulse.", "Nova greeting with a wave"],
  listening: ["nova-idle.webp", "I'm listening.", "Nova listening"],
  thinking: ["nova-thinking.webp", "Thinking…", "Nova thinking"],
  speaking: ["nova-speaking.webp", "Here's what I found.", "Nova speaking"],
  working: ["nova-working.webp", "Working on it…", "Nova working on a tablet"],
  done: ["nova-speaking.webp", "Done ✓", "Nova celebrating a finished job"],
  boundary: ["nova-idle.webp", "That needs your exact word first.", "Nova holding a kind boundary, approval needed"],
  away: ["nova-idle.webp", "Nova chat isn't open yet — guides below work.", "Nova away, ring dim, guides available"],
};
const NOVA_SIZES = ["porch", "companion", "chip"];
const GUIDES = [
  ["Welcome home to Pulse", "I'm Nova — New Outlook, Voices Amplified. This is your private headquarters. Beats, family, real love — not fake numbers.", "/pulse/home/", "Open Pulse Home"],
  ["Post a Beat", "Share text, photos or video with the neighborhood. You approve every post — nothing publishes without you.", "/pulse/home/#composeTitle", "Create a Beat"],
  ["Go Live", "Open Pulse Home, check camera and mic in the private backstage preview, then press Go Live when you're ready. You control both — nothing starts without you.", "/pulse/home/#pulseLive", "Open Go Live controls"],
  ["Connect", "Messages and people live in Connect. Beans helps outside Pulse; inside Pulse, I'm your host.", "/pulse/connect/", "Open Connect"],
  ["Your drafts & permissions", "Drafts wait for your exact approval. Permissions decide what any assistant may do — publish always asks, spend never.", "/pulse/?runtime=1&view=mypulse", "Manage drafts"],
];
const TEMPLATES = [
  ["Welcome Beat", "Welcome home to Pulse. 💗 New Outlook, Voices Amplified. We use Pulse for Pulse. Bang bang NBL gang 👊"],
  ["Studio run", "Studio run. SOFT & HOOD. Identity isn't something you wear — it's something you own. 💙"],
  ["Family check-in", "Family, check in. Who's building today? Drop your Beat and let the neighborhood hear you."],
  ["Thank you", "Thank you for rocking with New Beansland. Real ones know. Welcome home."],
];
function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
let presence = null;
function setNovaState(name, labelOverride) {
  const s = NOVA_STATES[name];
  if (!presence || !s) return false;
  presence.stage.dataset.state = name;
  presence.chip.dataset.state = name;
  for (const img of [presence.img, presence.chipImg]) {
    img.src = NOVA_ASSETS + s[0];
    img.alt = s[2];
  }
  presence.label.textContent = labelOverride || s[1];
  presence.chipLabel.textContent = labelOverride || s[1];
  return true;
}
function buildPresence(root) {
  const wrap = el("div", "nova-presence");
  // Chip bar — the default, compact face. One tap expands her.
  const chip = el("button", "nova-chipbar");
  chip.type = "button";
  chip.dataset.size = "chip";
  chip.dataset.state = "greeting";
  chip.setAttribute("aria-expanded", "false");
  chip.setAttribute("aria-controls", "novaStage");
  chip.setAttribute("aria-label", "Nova — tap to expand. Guides first, chat not open yet");
  const chipImg = el("img", "nova-chip-face");
  chipImg.src = NOVA_ASSETS + NOVA_STATES.greeting[0];
  chipImg.alt = NOVA_STATES.greeting[2];
  chipImg.loading = "eager";
  chipImg.decoding = "async";
  const chipText = el("span", "nova-chip-text");
  const chipName = el("strong", null, "Nova");
  const chipLabel = el("span", "nova-chip-label", NOVA_STATES.greeting[1]);
  chipLabel.setAttribute("role", "status");
  chipLabel.setAttribute("aria-live", "polite");
  chipText.append(chipName, chipLabel);
  const chevron = el("span", "nova-chevron", "▾");
  chevron.setAttribute("aria-hidden", "true");
  chip.append(chipImg, chipText, chevron);

  const stage = el("section", "nova-stage");
  stage.id = "novaStage";
  stage.dataset.size = "companion";
  stage.dataset.state = "greeting";
  stage.hidden = true;
  stage.setAttribute("aria-label", "Nova presence — guides first, chat not open yet");
  const bubble = el("div", "nova-bubble");
  const dot = el("span", "nova-dot");
  dot.setAttribute("aria-hidden", "true");
  const label = el("span", null, NOVA_STATES.greeting[1]);
  bubble.append(dot, label);
  const ring = el("div", "nova-ring");
  ring.setAttribute("aria-hidden", "true");
  const img = el("img", "nova-figure");
  img.src = NOVA_ASSETS + NOVA_STATES.greeting[0];
  img.alt = NOVA_STATES.greeting[2];
  img.loading = "lazy";
  img.decoding = "async";
  stage.append(bubble, ring, img);

  const sizes = el("div", "nova-sizes");
  sizes.setAttribute("role", "group");
  sizes.setAttribute("aria-label", "Nova size");
  sizes.hidden = true;
  const sizeButtons = {};
  // Greeting timer: wave is seen folded on the Chip face; expanding
  // during greeting restarts it so the stage wave is not already spent
  // while hidden. Then she settles honestly into away (chat closed).
  let greetTimer = null;
  function armGreeting() {
    clearTimeout(greetTimer);
    greetTimer = setTimeout(() => { if (stage.dataset.state === "greeting") setNovaState("away"); }, 3500);
  }
  function setSize(size) {
    const expanded = size !== "chip";
    stage.hidden = !expanded;
    sizes.hidden = !expanded;
    if (expanded) stage.dataset.size = size;
    chip.dataset.size = size;
    chip.setAttribute("aria-expanded", expanded ? "true" : "false");
    chip.setAttribute("aria-label", expanded
      ? "Nova — tap to fold back to chip. Guides first, chat not open yet"
      : "Nova — tap to expand. Guides first, chat not open yet");
    chevron.textContent = expanded ? "▴" : "▾";
    if (expanded && stage.dataset.state === "greeting") {
      stage.dataset.state = ""; chip.dataset.state = "";
      void stage.offsetWidth;
      stage.dataset.state = "greeting"; chip.dataset.state = "greeting";
      armGreeting();
    }
    for (const [name, b] of Object.entries(sizeButtons)) {
      b.setAttribute("aria-pressed", name === size ? "true" : "false");
    }
  }
  for (const size of NOVA_SIZES) {
    const b = el("button", "nova-size", size[0].toUpperCase() + size.slice(1));
    b.type = "button";
    b.dataset.size = size;
    b.setAttribute("aria-pressed", size === "chip" ? "true" : "false");
    b.addEventListener("click", () => setSize(size));
    sizeButtons[size] = b;
    sizes.append(b);
  }
  chip.addEventListener("click", () => {
    setSize(chip.getAttribute("aria-expanded") === "true" ? "chip" : "companion");
  });
  wrap.append(chip, stage, sizes);
  root.append(wrap);
  presence = { stage, img, label, chip, chipImg, chipLabel };
  // Chat is closed today: greet, then settle honestly into away.
  armGreeting();
}
function mount() {
  const root = document.querySelector("#novaPilot");
  if (!root || root.dataset.mounted) return;
  root.dataset.mounted = "1";
  buildPresence(root);
  const hero = el("div", "card nova-hero");
  const face = el("div", "nova-face", "N");
  face.setAttribute("aria-hidden", "true");
  const copy = el("div");
  copy.append(el("h2", null, "Nova, your Pulse host"),
    el("p", null, "Small text pilot: guides and templates below work right now, no AI needed. When Nova chat opens here it stays text-only and capped — no voice, no video, no search, no surprise charges."));
  hero.append(face, copy);
  root.append(hero);
  const grid = el("div", "nova-grid");
  for (const [title, body, href, label] of GUIDES) {
    const card = el("article", "card nova-card");
    const a = el("a", "stage-link", label);
    a.href = href;
    a.addEventListener("focus", () => setNovaState("speaking", title + " — tap to open."));
    a.addEventListener("blur", () => setNovaState("away"));
    card.append(el("h3", null, title), el("p", null, body), a);
    grid.append(card);
  }
  root.append(grid);
  const head = el("div", "section-head");
  head.append(el("h2", null, "Beat templates — copy, make it yours"));
  root.append(head);
  const list = el("div", "nova-grid");
  for (const [title, body] of TEMPLATES) {
    const card = el("article", "card nova-card");
    const btn = el("button", "nova-copy", "Copy template");
    btn.type = "button";
    btn.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(body); btn.textContent = "Copied 💜"; setNovaState("done", "Copied ✓ Make it yours."); }
      catch { btn.textContent = "Select the text to copy"; }
      setTimeout(() => { btn.textContent = "Copy template"; setNovaState("away"); }, 2000);
    });
    card.append(el("h3", null, title), el("p", null, body), btn);
    list.append(card);
  }
  root.append(list);
  const inbox = el("article", "card nova-card nova-inbox-state");
  inbox.append(el("h3", null, "Message Nova"),
    el("p", null, "Nova chat is not open yet — guides first, no fake inbox. Messages sent to other people in Connect (including Shia) do not reach Nova. When Nova chat opens here, this is where your private thread with her will live, and nothing will post, message, or spend without your exact approval."));
  const whyBtn = el("button", "nova-copy", "Why can't I message Nova yet?");
  whyBtn.type = "button";
  whyBtn.addEventListener("click", () => setNovaState("boundary", "Chat opens only with your exact approval rules in place — guides first."));
  const inboxLink = el("a", "stage-link", "Open Connect");
  inboxLink.href = "/pulse/connect/";
  inbox.append(whyBtn, inboxLink);
  root.append(inbox);
  root.append(el("p", "nova-note", "Fallback always on: if Nova chat is ever unavailable, these guides and templates still work. Nothing here posts, messages, or spends for you. These guides run on this page — they do not send your words to an AI or save a memory of you."));
  if (location.hash === "#nova") {
    document.querySelector('[data-nav="nova"]')?.click();
  }
}
mount();
