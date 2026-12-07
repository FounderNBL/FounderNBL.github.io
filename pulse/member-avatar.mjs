// Only the existing NBL Social avatar contract is accepted.
export function memberAvatarUrl(raw) {
  try {
    const u = new URL(String(raw || ""));
    return u.protocol === "https:" && u.hostname.endsWith(".stream-io-cdn.com") &&
      !u.username && !u.password ? u.href : null;
  } catch { return null; }
}
export function renderMemberAvatar(host, raw, fallback) {
  if (!host) return;
  const src = memberAvatarUrl(raw);
  host.replaceChildren(document.createTextNode(fallback));
  if (!src) return;
  const img = document.createElement("img");
  img.alt = "";
  img.style.cssText = "width:100%;height:100%;object-fit:cover;border-radius:50%;display:block";
  img.addEventListener("error", () => {
    if (img.parentNode === host) img.replaceWith(document.createTextNode(fallback));
  }, {once:true});
  img.referrerPolicy = "no-referrer";
  host.replaceChildren(img);
  img.src = src;
}
