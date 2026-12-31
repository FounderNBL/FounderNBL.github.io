// Compatibility export; the browser entry imports the existing public-video module.
export {readSharedBeat} from "../messenger/social-video-connect.mjs";

// Incoming shared-file intake (Android share sheet -> installed Pulse).
// The service worker (pulse/sw.js) stashes one file in Cache Storage on
// this device only; the composer reads it back for review. Nothing here
// uploads or posts. Limits mirror the Beat composer exactly.
export const SHARE_CACHE = "nbl-pulse-share-v1";
export const SHARE_SLOT = "/pulse/__shared_media__";
export const SHARE_MAX_AGE_MS = 60 * 60 * 1000;
const VIDEO_TYPES = new Set(["video/mp4", "video/webm"]);
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
export const SHARE_LIMITS = { video: 40 * 1024 * 1024, image: 8 * 1024 * 1024 };

export function validateSharedFile(file) {
  if (!file || !file.size) return { ok: false, reason: "empty" };
  const kind = VIDEO_TYPES.has(file.type) ? "video" : IMAGE_TYPES.has(file.type) ? "image" : null;
  if (!kind) return { ok: false, reason: "unsupported" };
  if (file.size > SHARE_LIMITS[kind]) return { ok: false, reason: "too-large" };
  return { ok: true, kind };
}

export function sharedFileErrorMessage(reason) {
  if (reason === "too-large") return "That shared file is too big for a Beat (video up to 40 MB, photo up to 8 MB). Nothing was posted.";
  if (reason === "unsupported") return "Pulse can take a shared MP4/WebM video or JPEG/PNG/WebP photo. That file type is not supported yet. Nothing was posted.";
  return "Pulse could not read what you shared. Nothing was posted.";
}
