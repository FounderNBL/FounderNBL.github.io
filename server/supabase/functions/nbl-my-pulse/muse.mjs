import { boundRevision, digest, mediaExtensions, mediaLimit, plannedActivityId, revisionPattern, uuid,
  validMedia, verifiedReceipt } from "./muse-model.mjs";

const bucket = "my-pulse-muse";
const grants = "nbl_muse_publisher_grants";
const approvals = "nbl_muse_chat_approvals";
const drafts = "nbl_pulse_drafts";
const tokenPattern = /^nbl_muse_[0-9a-f]{64}$/;
const managedFields = "id,clerk_user_id,title,body,status,muse_request_id,muse_revision,muse_media_path,muse_media_type,muse_media_sha,muse_approved_grant,muse_claimed_at,muse_receipt,muse_chat_receipt_id";
const agentActions = new Set(["muse_submit", "muse_status", "muse_publish", "muse_publish_chat_approved"]);
const ownerActions = new Set(["muse_grant_create", "muse_grant_revoke", "muse_preview", "muse_approve", "muse_withdraw", "muse_publish_now", "muse_chat_approval_decide", "muse_check_status"]);
export const museActions = new Set([...agentActions, ...ownerActions]);
export const draftFields = "id,title,body,kind,destination,image_url,image_source,status,posted_via,thread_ref,inbound_ref,reply_claimed_at,reply_receipt,created_at,updated_at,muse_request_id,muse_revision,muse_media_type,muse_claimed_at,muse_receipt";

export async function readRequest(req) {
  const limit = Math.ceil(mediaLimit / 3) * 4 + 12000;
  if (Number(req.headers.get("content-length")) > limit) throw new RangeError();
  const reader = req.body?.getReader();
  if (!reader) return {};
  const decoder = new TextDecoder();
  let size = 0;
  let content = "";
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    size += chunk.value.length;
    if (size > limit) { await reader.cancel(); throw new RangeError(); }
    content += decoder.decode(chunk.value, { stream: true });
  }
  try { return JSON.parse(content + decoder.decode()); } catch { return {}; }
}

function one(result) {
  if (result.error) throw new Error("muse_storage_unavailable");
  return result.data;
}

export async function founderRole(db, owner) {
  const row = one(await db.from("nbl_chat_usage_accounts").select("role")
    .eq("clerk_user_id", owner).maybeSingle());
  return String(row?.role || "").toLowerCase() === "founder";
}

function statusOf(draft, grantId) {
  return {
    draft_id: draft.id, revision: draft.muse_revision,
    status: draft.muse_receipt?.status ?? (draft.muse_claimed_at ? "receipt_pending" :
      draft.status === "approved" && grantId && draft.muse_approved_grant === grantId ? "approved" : "pending_approval"),
    receipt: draft.muse_receipt ?? null,
  };
}

function publicApproval(row, grantId) {
  if (!row) return null;
  // A Yes bound to a rotated/revoked grant epoch is not redeemable by
  // the current key, so its receipt is never handed out again.
  const redeemable = row.decision === "yes" && !row.consumed_at && !row.revoked_at &&
    row.grant_id === grantId;
  return { receipt_id: redeemable ? row.receipt_id : null,
    decision: row.decision, statement: row.statement || null,
    approved_at: row.created_at, expires_at: row.expires_at,
    consumed: !!row.consumed_at, revoked: !!row.revoked_at };
}

export async function handleMuse(req, body, { db, identity, reply, streamClient }) {
  const answer = (value, status = 200) => reply(req, { ok: status < 400, ...value }, status);
  const fail = (reason, status = 400) => answer({ reason }, status);
  const action = body.action;
  if (!museActions.has(action)) return fail("invalid_muse_action");
  const isAgent = agentActions.has(action);
  let owner;
  let grant;
  if (isAgent) {
    const auth = req.headers.get("authorization") || "";
    const token = auth.slice(7);
    if (!auth.startsWith("Bearer ") || !tokenPattern.test(token)) return fail("muse_authorization_required", 401);
    grant = one(await db.from(grants).select("clerk_user_id,grant_id,expires_at")
      .eq("token_sha", await digest(token)).gt("expires_at", new Date().toISOString()).maybeSingle());
    if (!grant || !await founderRole(db, grant.clerk_user_id)) return fail("muse_authorization_required", 401);
    owner = grant.clerk_user_id;
  } else {
    owner = await identity(req);
    if (!owner) return fail("sign_in_required", 401);
    if (!await founderRole(db, owner)) return fail("founder_required", 403);
  }

  if (action === "muse_grant_create") {
    const token = "nbl_muse_" + Array.from(crypto.getRandomValues(new Uint8Array(32)),
      b => b.toString(16).padStart(2, "0")).join("");
    const expires = new Date(Date.now() + 30 * 86400000).toISOString();
    one(await db.from(grants).upsert({
      clerk_user_id: owner, token_sha: await digest(token), grant_id: crypto.randomUUID(), expires_at: expires,
    }, { onConflict: "clerk_user_id" }));
    return answer({ token, expires_at: expires });
  }
  if (action === "muse_grant_revoke") {
    one(await db.from(grants).delete().eq("clerk_user_id", owner));
    return answer({ revoked: true });
  }

  const storage = db.storage.from(bucket);
  if (action === "muse_submit") {
    const { request_id, caption, media_base64, media_type } = body;
    const title = body.title ?? "";
    if (!uuid.test(request_id) || typeof title !== "string" || title.length > 200 ||
        typeof caption !== "string" || !caption.trim() || caption.length > 1500) return fail("invalid_draft");
    let bytes;
    let sha = null;
    if (media_base64 != null || media_type != null) {
      if (!Object.hasOwn(mediaExtensions, media_type) || typeof media_base64 !== "string" ||
          media_base64.length > Math.ceil(mediaLimit / 3) * 4) return fail("invalid_media");
      try { bytes = Uint8Array.from(atob(media_base64), c => c.charCodeAt(0)); }
      catch { return fail("invalid_media"); }
      if (!validMedia(bytes, media_type)) return fail("invalid_media");
      sha = await digest(bytes);
    }
    const revision = await boundRevision(title, caption, media_type, sha);
    const findExisting = async () => one(await db.from(drafts).select(managedFields)
      .eq("clerk_user_id", owner).eq("muse_request_id", request_id).maybeSingle());
    const existingResponse = (row) => row.muse_revision === revision
      ? answer(statusOf(row, grant.grant_id)) : fail("request_id_reused_with_different_content", 409);
    const existing = await findExisting();
    if (existing) return existingResponse(existing);

    const id = crypto.randomUUID();
    const path = bytes ? id + "." + mediaExtensions[media_type] : null;
    if (path) one(await storage.upload(path, bytes, { contentType: media_type, upsert: false }));
    const created = await db.from(drafts).insert({
      id, clerk_user_id: owner, title, body: caption, destination: "pulse", status: "pending_approval",
      kind: media_type === "video/mp4" ? "video" : "beat",
      muse_request_id: request_id, muse_revision: revision, muse_media_path: path,
      muse_media_type: media_type ?? null, muse_media_sha: sha,
    }).select(managedFields).single();
    if (created.error) {
      // Remove only a confirmed conflict's unreferenced upload. A lost response
      // may have committed this row and must not destroy its approved bytes.
      const duplicate = await findExisting();
      if (duplicate) {
        if (path && duplicate.id !== id) await storage.remove([path]);
        return existingResponse(duplicate);
      }
      throw new Error("muse_storage_unavailable");
    }
    return answer(statusOf(created.data, grant.grant_id), 201);
  }

  const { draft_id: id, revision } = body;
  if (!uuid.test(id) || !revisionPattern.test(revision)) return fail("invalid_revision");
  // Muse chat supplies no independently signed human receipt, so a
  // collaborator statement is never approval. The Founder taps Yes/No/
  // Changes on the exact draft while signed in with Clerk; that creates a
  // short-lived, one-time receipt bound below. Nova may only redeem it.
  let approvalRow = null;
  if (action === "muse_publish_chat_approved" && !uuid.test(body.receipt_id || "")) {
    return fail("chat_approval_required", 401);
  }
  const ownDraft = () => db.from(drafts).select(managedFields).eq("id", id)
    .eq("clerk_user_id", owner).eq("destination", "pulse").eq("muse_revision", revision);
  const row = one(await ownDraft().maybeSingle());
  if (!row || !row.muse_request_id) return fail("draft_revision_not_found", 404);

  if (action === "muse_chat_approval_decide") {
    const decision = body.decision;
    const statement = typeof body.statement === "string" ? body.statement.trim() : "";
    if (!["yes", "no", "changes"].includes(decision) || statement.length > 200) {
      return fail("invalid_decision");
    }
    if (row.muse_claimed_at || row.muse_receipt) return fail("publish_already_claimed", 409);
    if (await boundRevision(row.title, row.body, row.muse_media_type, row.muse_media_sha) !== revision) {
      return fail("approved_revision_changed", 409);
    }
    // Serialized on the draft row inside the RPC: a No/Changes here
    // revokes every earlier eligible Yes and clears any legacy grant
    // approval in the same transaction, and a claim racing this
    // decision either wins first (this returns "claimed") or loses to
    // the revocation inside its own atomic claim.
    const receiptId = crypto.randomUUID();
    const decided = one(await db.rpc("nbl_decide_muse_chat_approval", {
      p_owner: owner, p_draft: id, p_revision: revision, p_receipt: receiptId,
      p_decision: decision, p_statement: statement || null,
      p_media_sha: row.muse_media_sha,
    }));
    if (decided?.result === "claimed") return fail("publish_already_claimed", 409);
    if (decided?.result === "grant_required") return fail("muse_grant_required", 409);
    if (decided?.result !== "ok") return fail("approved_revision_changed", 409);
    return answer({ draft_id: id, revision, decision,
      receipt_id: decision === "yes" ? receiptId : null,
      expires_at: decided.expires_at });
  }
  if (action === "muse_publish_chat_approved") {
    approvalRow = one(await db.from(approvals).select("*")
      .eq("receipt_id", body.receipt_id).maybeSingle());
    if (!approvalRow || approvalRow.decision !== "yes") return fail("chat_approval_required", 401);
    if (approvalRow.clerk_user_id !== owner || approvalRow.draft_id !== id ||
        approvalRow.revision !== revision || approvalRow.media_sha !== row.muse_media_sha) {
      return fail("chat_approval_mismatch", 409);
    }
    if (approvalRow.grant_id !== grant.grant_id && !row.muse_receipt && !row.muse_claimed_at) {
      // Yes was issued under a previous Muse key. Rotation/revocation
      // revoked it; the reconnected key needs a fresh Founder Yes.
      // (The atomic claim re-verifies this under lock regardless.)
      return fail("chat_approval_grant_changed", 409);
    }
    if (approvalRow.revoked_at && !row.muse_receipt && !row.muse_claimed_at) {
      return fail("chat_approval_superseded", 409);
    }
    if (approvalRow.consumed_at && !row.muse_receipt && !row.muse_claimed_at) {
      return fail("chat_approval_replayed", 409);
    }
    if (Date.parse(approvalRow.expires_at) <= Date.now() && !row.muse_receipt && !row.muse_claimed_at) {
      return fail("chat_approval_expired", 409);
    }
    // When the draft is already claimed this nominated receipt only
    // authorizes recovery of the existing post. Provenance is never
    // taken from it: persistReceipt reads the winning receipt bound
    // on the draft at claim time (muse_chat_receipt_id).
  }

  if (action === "muse_preview") {
    if (!row.muse_media_path) return answer({ media_base64: null });
    const blob = one(await storage.download(row.muse_media_path));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    if (!validMedia(bytes, row.muse_media_type) || await digest(bytes) !== row.muse_media_sha) {
      return fail("approved_media_changed", 409);
    }
    // Each chunk is a multiple of three so only the final chunk is padded.
    let encoded = "";
    for (let i = 0; i < bytes.length; i += 12288) {
      encoded += btoa(String.fromCharCode(...bytes.subarray(i, i + 12288)));
    }
    return answer({ media_base64: encoded, media_type: row.muse_media_type });
  }
  if (action === "muse_withdraw") {
    // Same draft-row lock as decide/claim; also revokes every eligible
    // chat Yes so an earlier receipt can never be redeemed afterwards.
    const withdrawn = one(await db.rpc("nbl_withdraw_muse_draft", {
      p_owner: owner, p_draft: id, p_revision: revision,
      p_receipt: crypto.randomUUID(),
    }));
    if (withdrawn !== "ok") return fail("publish_already_claimed", 409);
    const current = one(await ownDraft().maybeSingle());
    return answer(statusOf(current, null));
  }
  if (action === "muse_approve") {
    grant = one(await db.from(grants).select("grant_id").eq("clerk_user_id", owner)
      .gt("expires_at", new Date().toISOString()).maybeSingle());
    if (!grant) return fail("muse_grant_required", 409);
    const changed = one(await db.from(drafts).update({
      status: "approved", muse_approved_grant: grant.grant_id,
      muse_chat_receipt_id: null, updated_at: new Date().toISOString(),
    }).eq("id", id).eq("clerk_user_id", owner).eq("destination", "pulse")
      .eq("muse_revision", revision).is("muse_claimed_at", null).is("muse_receipt", null)
      .select(managedFields).maybeSingle());
    if (!changed) return fail("publish_already_claimed", 409);
    return answer(statusOf(changed, grant.grant_id));
  }
  const direct = action === "muse_publish_now";
  const chatApproved = action === "muse_publish_chat_approved";
  if (row.muse_receipt) return answer(statusOf(row, grant?.grant_id));
  // A status check is never a publish order. A stale pending row may
  // have been released after an upload failure; do not claim it again.
  if (action === "muse_check_status" && !row.muse_claimed_at) return answer(statusOf(row, null));
  if (action === "muse_status" && !row.muse_claimed_at) {
    const latest = one(await db.from(approvals).select("*").eq("clerk_user_id", owner)
      .eq("draft_id", id).eq("revision", revision)
      .order("seq", { ascending: false }).limit(1).maybeSingle());
    return answer({ ...statusOf(row, grant.grant_id), chat_approval: publicApproval(latest, grant.grant_id) });
  }
  const expectedId = await plannedActivityId(owner, id, revision);

  // Provenance comes only from the receipt bound on the draft at
  // claim time, whichever route recovers the post. A nominated
  // receipt, an old superseded Yes, or a direct/legacy claim can
  // never relabel who actually approved this publish.
  async function boundChatApproval(bindingId) {
    if (!bindingId) return null;
    const bound = one(await db.from(approvals).select("*")
      .eq("receipt_id", bindingId).maybeSingle());
    if (!bound || bound.decision !== "yes" || bound.clerk_user_id !== owner ||
        bound.draft_id !== id || bound.revision !== revision ||
        bound.media_sha !== row.muse_media_sha) return undefined;
    return { channel: "authenticated_founder_tap", decision: "yes",
      receipt_id: bound.receipt_id, statement: bound.statement || "Yes, post it",
      approved_at: bound.created_at, expires_at: bound.expires_at };
  }
  async function persistReceipt(activity) {
    const verified = verifiedReceipt(activity, expectedId, owner, revision);
    if (!verified) return fail("provider_receipt_unverified", 503);
    // The initial draft snapshot may be stale while a provider read is
    // in flight: an earlier upload can fail, release its claim, and a
    // fresh signed Yes can claim and send the same deterministic ID.
    // Read provenance from the actual current claim and compare-and-set
    // both its timestamp and binding; never relabel the newer claim.
    const currentClaim = one(await ownDraft().maybeSingle());
    if (currentClaim?.muse_receipt) return answer(statusOf(currentClaim, grant?.grant_id));
    if (!currentClaim?.muse_claimed_at) return fail("provider_receipt_unverified", 503);
    const bindingId = currentClaim.muse_chat_receipt_id ?? null;
    const chatApproval = await boundChatApproval(bindingId);
    if (chatApproval === undefined) return fail("chat_approval_provenance_unverified", 503);
    const receipt = chatApproval ? { ...verified, chat_approval: chatApproval } : verified;
    let save = db.from(drafts).update({
      muse_receipt: receipt, status: receipt.status === "accepted" ? "posted" : "approved",
      posted_via: receipt.status === "accepted" ? "muse" : null, updated_at: new Date().toISOString(),
    }).eq("id", id).eq("clerk_user_id", owner).eq("muse_revision", revision)
      .eq("muse_claimed_at", currentClaim.muse_claimed_at).is("muse_receipt", null);
    save = bindingId ? save.eq("muse_chat_receipt_id", bindingId) : save.is("muse_chat_receipt_id", null);
    const saved = one(await save.select(managedFields).maybeSingle());
    const current = saved ?? one(await ownDraft().maybeSingle());
    if (!current?.muse_receipt) return fail("provider_receipt_unverified", 503);
    return answer(statusOf(current, grant?.grant_id));
  }

  if (row.muse_claimed_at) {
    const client = await streamClient();
    let activity;
    try { activity = (await client.feeds.getActivity({ id: expectedId })).activity; }
    catch { return answer(statusOf(row, grant?.grant_id), 202); }
    if (!activity) return answer(statusOf(row, grant?.grant_id), 202);
    return persistReceipt(activity);
  }
  if (!direct && !chatApproved && (row.status !== "approved" || row.muse_approved_grant !== grant.grant_id)) return fail("draft_not_approved", 409);
  const client = await streamClient();
  let file;
  if (row.muse_media_path) {
    const blob = one(await storage.download(row.muse_media_path));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    if (!validMedia(bytes, row.muse_media_type) || await digest(bytes) !== row.muse_media_sha) {
      return fail("approved_media_changed", 409);
    }
    file = new File([bytes], row.muse_media_path, { type: row.muse_media_type });
  }
  if (await boundRevision(row.title, row.body, row.muse_media_type, row.muse_media_sha) !== revision)
    return fail("approved_revision_changed", 409);
  // The authenticated owner click is itself the explicit publish order.
  // No collaborator grant is necessary; both routes compete for the same atomic claim.
  const claimed = direct
    ? one(await db.from(drafts).update({status:"approved",muse_claimed_at:new Date().toISOString(),muse_chat_receipt_id:null})
      .eq("id",id).eq("clerk_user_id",owner).eq("destination","pulse").eq("muse_revision",revision)
      .is("muse_claimed_at",null).is("muse_receipt",null).select(managedFields).maybeSingle())
    : chatApproved
    ? one(await db.rpc("nbl_claim_muse_chat_approved", {
        p_owner: owner, p_grant: grant.grant_id, p_draft: id, p_revision: revision,
        p_receipt: approvalRow.receipt_id,
      }))
    : one(await db.rpc("nbl_claim_muse_beat", {
      p_owner: owner, p_grant: grant.grant_id, p_draft: id, p_revision: revision,
    }));
  if (!claimed) {
    const current = one(await ownDraft().maybeSingle());
    if (current?.muse_claimed_at) {
      return answer(statusOf(current, grant?.grant_id), current.muse_receipt ? 200 : 202);
    }
    if (chatApproved) {
      const latest = one(await db.from(approvals).select("*").eq("clerk_user_id", owner)
        .eq("draft_id", id).eq("revision", revision)
        .order("seq", { ascending: false }).limit(1).maybeSingle());
      const superseded = latest && latest.receipt_id !== approvalRow.receipt_id;
      return fail(superseded ? "chat_approval_superseded" : "chat_approval_replayed", 409);
    }
    return fail("approval_or_grant_changed", 409);
  }
  async function releaseBeforeSend() {
    // A failed chat-approved send returns the draft to pending: the yes was
    // for that attempt, and nothing stays approved without a receipt.
    const revert = chatApproved && row.status === "pending_approval"
      ? { muse_claimed_at: null, status: "pending_approval", muse_approved_grant: null, muse_chat_receipt_id: null }
      : { muse_claimed_at: null, muse_chat_receipt_id: null };
    one(await db.from(drafts).update(revert).eq("id", id)
      .eq("clerk_user_id", owner).eq("muse_revision", revision).is("muse_receipt", null));
    // The chat receipt stays consumed on purpose: un-consuming it could
    // resurrect a Yes the Founder has since superseded. A retry needs a
    // fresh signed Yes (A.B. review, Desk #170).
  }
  const attachments = [];
  if (file) {
    try {
      const video = row.muse_media_type === "video/mp4";
      const uploaded = video
        ? await client.uploadFile({ file, user: { id: owner } })
        : await client.uploadImage({ file, upload_sizes: [], user: { id: owner } });
      const url = new URL(uploaded.file);
      if (url.protocol !== "https:" || !url.hostname.endsWith(".stream-io-cdn.com")) throw new Error();
      attachments.push(video ? { type: "video", asset_url: url.href, custom: {} }
        : { type: "image", image_url: url.href, custom: {} });
    } catch {
      // No addActivity was attempted. Release the claim for a safe upload retry.
      await releaseBeforeSend();
      return fail("media_upload_retryable", 503);
    }
  }
  const stillGranted = direct ? true : one(await db.from(grants).select("grant_id").eq("clerk_user_id", owner)
    .eq("grant_id", grant.grant_id).gt("expires_at", new Date().toISOString()).maybeSingle());
  if (!stillGranted || !await founderRole(db, owner)) {
    await releaseBeforeSend();
    return fail("approval_or_grant_changed", 409);
  }
  // An ambiguous provider response leaves the claim in place. Recovery reads
  // Stream by deterministic ID. It never starts another addActivity call.
  let activity;
  try {
    activity = (await client.feeds.addActivity({
      id: expectedId, feeds: ["user:" + owner], user_id: owner, type: "post",
      text: row.body, visibility: "public", force_moderation: true, attachments,
      custom: { nbl_muse_revision: revision },
    })).activity;
  } catch { return answer({ draft_id: id, revision, status: "receipt_pending", receipt: null }, 202); }
  // Reconcile the actual current winning claim, never caller-nominated provenance.
  return persistReceipt(activity);
}
