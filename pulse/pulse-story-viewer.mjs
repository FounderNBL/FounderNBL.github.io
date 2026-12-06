// Pulse story viewer: fullscreen overlay that plays the real video from a
// feed card. Loaded dynamically after core binding (see
// pulse-story-highlights.mjs); import failure falls back to scrolling to
// the original card. No new backend calls, no sample content, no 5s
// auto-advance: real videos play to their own length (native videos advance
// on `ended`; YouTube cannot report its end cross-origin, so it plays until
// the viewer closes it or moves on).

let overlay = null;
let mediaBox = null;
let progressFill = null;
let progressBar = null;
let authorLabel = null;
let current = null;
let items = [];
let index = 0;
let onKeyDown = null;

function buildOverlay() {
  overlay = document.createElement("div");
  overlay.className = "pulse-story-viewer";
  overlay.hidden = true;
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-label", "Story viewer");
  mediaBox = document.createElement("div");
  mediaBox.className = "pulse-story-viewer-media";
  progressBar = document.createElement("div");
  progressBar.className = "pulse-story-viewer-progress";
  progressFill = document.createElement("span");
  progressBar.append(progressFill);
  mediaBox.append(progressBar);
  authorLabel = document.createElement("div");
  authorLabel.className = "pulse-story-viewer-author";
  mediaBox.append(authorLabel);
  const close = document.createElement("button");
  close.type = "button";
  close.className = "pulse-story-viewer-close";
  close.setAttribute("aria-label", "Close story viewer");
  close.textContent = "✕";
  close.addEventListener("click", closeViewer);
  const prev = document.createElement("button");
  prev.type = "button";
  prev.className = "pulse-story-viewer-nav";
  prev.dataset.nav = "prev";
  prev.setAttribute("aria-label", "Previous story");
  prev.textContent = "‹";
  prev.addEventListener("click", (event) => { event.stopPropagation(); show(index - 1); });
  const next = document.createElement("button");
  next.type = "button";
  next.className = "pulse-story-viewer-nav";
  next.dataset.nav = "next";
  next.setAttribute("aria-label", "Next story");
  next.textContent = "›";
  next.addEventListener("click", (event) => { event.stopPropagation(); show(index + 1); });
  mediaBox.append(prev, next);
  overlay.append(mediaBox, close);
  overlay.addEventListener("click", (event) => { if (event.target === overlay) closeViewer(); });
  document.body.append(overlay);
}

function stopCurrent() {
  if (!current) return;
  if (current.tagName === "VIDEO") {
    current.pause();
    current.removeEventListener("ended", onEnded);
    current.removeEventListener("timeupdate", onTimeUpdate);
  }
  current.remove();
  current = null;
}

function onEnded() { show(index + 1); }
function onTimeUpdate() {
  if (current && current.duration) progressFill.style.width = (current.currentTime / current.duration * 100) + "%";
}

function show(nextIndex) {
  if (!items.length) return;
  if (nextIndex < 0) nextIndex = 0;
  if (nextIndex >= items.length) { closeViewer(); return; }
  index = nextIndex;
  const item = items[index];
  stopCurrent();
  progressFill.style.width = "0";
  authorLabel.textContent = (item.author || "NBL member") + " · " + (item.provider || "Video");
  if (item.video) {
    const preview = item.video.cloneNode(false);
    preview.controls = true;
    preview.autoplay = true;
    preview.playsInline = true;
    preview.setAttribute("aria-label", "Story video from " + (item.author || "NBL member"));
    preview.addEventListener("ended", onEnded);
    preview.addEventListener("timeupdate", onTimeUpdate);
    progressBar.style.display = "";
    item.video.pause?.();
    current = preview;
    mediaBox.prepend(preview);
    const played = preview.play();
    if (played) played.catch(() => {});
  } else if (item.youtube) {
    const frame = document.createElement("iframe");
    const src = item.youtube.getAttribute("src") || "";
    frame.src = src.includes("?") ? src + "&autoplay=1" : src + "?autoplay=1";
    frame.title = "Story video from " + (item.author || "NBL member");
    frame.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    frame.allowFullscreen = true;
    // No cross-origin progress for YouTube embeds: hide the bar.
    progressBar.style.display = "none";
    current = frame;
    mediaBox.prepend(frame);
  } else {
    return;
  }
  overlay.hidden = false;
  document.body.style.overflow = "hidden";
}

export function closePulseStoryViewer() { closeViewer(); }

function closeViewer() {
  stopCurrent();
  if (overlay) overlay.hidden = true;
  document.body.style.overflow = "";
  if (onKeyDown) document.removeEventListener("keydown", onKeyDown);
  onKeyDown = null;
}

export async function openPulseStoryViewer(storyItems, startIndex) {
  if (!Array.isArray(storyItems) || !storyItems.length) return false;
  const first = storyItems[startIndex] || storyItems[0];
  if (!first || (!first.video && !first.youtube)) return false;
  if (!overlay) buildOverlay();
  if (!onKeyDown) {
    onKeyDown = (event) => {
      if (event.key === "Escape") closeViewer();
      else if (event.key === "ArrowLeft") show(index - 1);
      else if (event.key === "ArrowRight") show(index + 1);
    };
    document.addEventListener("keydown", onKeyDown);
  }
  items = storyItems;
  show(Math.max(0, startIndex || 0));
  // The native clone must actually start; a rejected play means fall back.
  if (current && current.tagName === "VIDEO") {
    try { await current.play(); }
    catch { closeViewer(); return false; }
  }
  return !overlay.hidden;
}
