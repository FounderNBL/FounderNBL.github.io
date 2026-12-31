// NBL Pulse service worker — incoming share target only.
// Intercepts the POST from the Android share sheet (manifest
// share_target), stashes one shared photo/video on this device, and
// redirects into Pulse where the existing composer picks it up for
// review. Nothing is uploaded or posted here. Every other request
// passes straight through: no caching, no offline shell.
const SHARE_CACHE = "nbl-pulse-share-v1";
const SHARE_SLOT = "/pulse/__shared_media__";
const MAX_VIDEO_BYTES = 40 * 1024 * 1024; // mirrors the Beat composer
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const VIDEO_TYPES = new Set(["video/mp4", "video/webm"]);
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

function redirect(params) {
  const url = new URL("/pulse/", self.location.origin);
  for (const [key, value] of Object.entries(params)) {
    if (value) url.searchParams.set(key, value);
  }
  return Response.redirect(url.href, 303);
}

async function handleShare(request) {
  let form;
  try { form = await request.formData(); }
  catch { return redirect({ shared_error: "empty" }); }
  const title = String(form.get("share_title") || "").slice(0, 500);
  const text = String(form.get("share_text") || "").slice(0, 1500);
  const link = String(form.get("share_url") || "").slice(0, 2048);
  const file = form.get("shared_media");
  const base = { share_title: title, share_text: text, share_url: link };
  if (!file || typeof file === "string" || !file.size) {
    // Link/text-only share: same flow as before, through the composer.
    return redirect(base);
  }
  const isVideo = VIDEO_TYPES.has(file.type);
  const isImage = IMAGE_TYPES.has(file.type);
  if (!isVideo && !isImage) return redirect({ ...base, shared_error: "unsupported" });
  if (file.size > (isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES)) {
    return redirect({ ...base, shared_error: "too-large" });
  }
  const cache = await caches.open(SHARE_CACHE);
  await cache.put(SHARE_SLOT, new Response(file, {
    headers: {
      "content-type": file.type,
      "x-shared-file-name": encodeURIComponent(file.name || (isVideo ? "shared-video" : "shared-photo")),
      "x-shared-at": String(Date.now()),
    },
  }));
  return redirect({ ...base, shared_file: "1" });
}

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === "POST" && url.pathname === "/pulse/share-target") {
    event.respondWith(handleShare(event.request));
  }
  // All other requests: default network handling, untouched.
});
