// Pure Saved Beats search helpers (Pulse PR #142, A.B. review fix).
// The loaded page is the signed-in member's 20 most recent bookmarks;
// search filters that snapshot locally — typing makes no provider call.
export const SAVED_PAGE_LIMIT = 20;
export function validSavedMarks(marks) {
  return (Array.isArray(marks) ? marks : []).filter(
    (mark) => mark?.activity?.id && !mark.activity.deleted_at,
  );
}
export function filterSavedMarks(marks, query, captionOf) {
  const q = String(query || "").trim().toLowerCase();
  const valid = validSavedMarks(marks);
  if (!q) return valid;
  return valid.filter((mark) =>
    String(captionOf(mark.activity) || "").toLowerCase().includes(q),
  );
}
export function savedSearchStatus(shown, loaded, query) {
  const q = String(query || "").trim();
  if (!loaded)
    return q
      ? "No saved Beats to search yet. Tap Save on a Beat to keep it here."
      : "No saved Beats yet. Tap Save on a Beat to keep it here.";
  if (q && !shown)
    return `No matches in your ${loaded} most recent saved Beat${loaded === 1 ? "" : "s"}.`;
  if (q)
    return `${shown} of your ${loaded} most recent saved Beat${loaded === 1 ? "" : "s"} matching your search.`;
  return loaded >= SAVED_PAGE_LIMIT
    ? `Your ${loaded} most recent saved Beats.`
    : `${loaded} saved Beat${loaded === 1 ? "" : "s"}.`;
}
