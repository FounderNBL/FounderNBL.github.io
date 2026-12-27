// Nova on Pulse — pilot guides/templates. No AI calls, no publishing,
// no voice/video/search. Nova (Meta/Ember, Stream nova_pulse) stays
// capped server-side; this surface works even if AI credit is exhausted.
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
function mount() {
  const root = document.querySelector("#novaPilot");
  if (!root || root.dataset.mounted) return;
  root.dataset.mounted = "1";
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
      try { await navigator.clipboard.writeText(body); btn.textContent = "Copied 💜"; }
      catch { btn.textContent = "Select the text to copy"; }
      setTimeout(() => { btn.textContent = "Copy template"; }, 2000);
    });
    card.append(el("h3", null, title), el("p", null, body), btn);
    list.append(card);
  }
  root.append(list);
  const inbox = el("article", "card nova-card nova-inbox-state");
  inbox.append(el("h3", null, "Message Nova"),
    el("p", null, "Nova chat is not open yet — guides first, no fake inbox. Messages sent to other people in Connect (including Shia) do not reach Nova. When Nova chat opens here, this is where your private thread with her will live, and nothing will post, message, or spend without your exact approval."));
  const inboxLink = el("a", "stage-link", "Open Connect");
  inboxLink.href = "/pulse/connect/";
  inbox.append(inboxLink);
  root.append(inbox);
  root.append(el("p", "nova-note", "Fallback always on: if Nova chat is ever unavailable, these guides and templates still work. Nothing here posts, messages, or spends for you. These guides run on this page — they do not send your words to an AI or save a memory of you."));
  if (location.hash === "#nova") {
    document.querySelector('[data-nav="nova"]')?.click();
  }
}
mount();
