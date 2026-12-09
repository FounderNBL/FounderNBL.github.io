export const mediaLimit = 6 * 1024 * 1024;
export const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const revisionPattern = /^[0-9a-f]{64}$/;
export const mediaExtensions = Object.freeze({
  "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "video/mp4": "mp4",
});

export async function digest(bytes) {
  const input = typeof bytes === "string" ? new TextEncoder().encode(bytes) : bytes;
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", input)),
    byte => byte.toString(16).padStart(2, "0")).join("");
}

export function validMedia(bytes, mime) {
  if (bytes.length < 16 || bytes.length > mediaLimit) return false;
  const letters = (start, end) => String.fromCharCode(...bytes.subarray(start, end));
  if (mime === "image/png") return bytes.slice(0, 8).join(",") === "137,80,78,71,13,10,26,10";
  if (mime === "image/jpeg") return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (mime === "image/webp") return letters(0, 4) === "RIFF" && letters(8, 12) === "WEBP";
  if (mime === "video/mp4") {
    const size = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0);
    return letters(4, 8) === "ftyp" && size >= 16 && size <= bytes.length;
  }
  return false;
}

export function boundRevision(title, text, mediaType, mediaSha) {
  return digest(JSON.stringify(["pulse", title, text, mediaType ?? null, mediaSha ?? null]));
}

export async function plannedActivityId(owner, draft, revision) {
  return "mypulse-" + (await digest(JSON.stringify(["muse", owner, draft, revision]))).slice(0, 48);
}

export function verifiedReceipt(activity, expectedId, owner, revision) {
  if (!activity || activity.id !== expectedId ||
      activity.user?.id !== owner || activity.custom?.nbl_muse_revision !== revision ||
      activity.visibility !== "public" || activity.deleted_at) return null;
  const action = String(activity.moderation?.action || activity.moderation_action || "").toLowerCase();
  const held = activity.hidden === true ||
    ["remove", "shadow", "shadow_block", "bounce", "flag", "pending", "review"].includes(action);
  return {
    status: held ? "held" : "accepted",
    activity_id: activity.id,
    beat_url: "https://newbeansland.org/pulse/?post=" + encodeURIComponent(activity.id),
  };
}
