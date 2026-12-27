import { boundRevision, digest, mediaExtensions, mediaLimit, plannedActivityId, revisionPattern, uuid,
  validMedia, verifiedReceipt } from "./muse-model.mjs";

const bucket = "my-pulse-muse";
const grants = "nbl_muse_publisher_grants";
const drafts = "nbl_pulse_drafts";
const tokenPattern = /^nbl_muse_[0-9a-f]{64}$/;
const managedFields = "id,clerk_user_id,title,body,status,muse_request_id,muse_revision,muse_media_path,muse_media_type,muse_media_sha,muse_approved_grant,muse_claimed_at,muse_receipt";
const agentActions = new Set(["muse_submit", "muse_status", "muse_publish", "muse_publish_chat_approved"]);
const ownerActions = new Set(["muse_grant_create", "muse_grant_revoke", "muse_preview", "muse_approve", "muse_withdraw", "muse_publish_now"]);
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
      draft.status === "approved" && draft.muse_approved_grant === grantId ? "approved" : "pending_approval"),
    receipt: draft.muse_receipt ?? null,
  };
}

export async function handleMuse(req, body, { db, identity, reply, streamClient }) {
  const answer = (value, status = 200) => reply(req, { ok: status < 400, ...value }, status);
  const fail = (reason, status = 400) => answer({ reason }, status);
  const action = body.action;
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
  // Founder chat approval (Dec 26 order): Nova shows the exact image+caption,
  // Jamel answers yes/no/changes in chat, and a yes publishes that exact
  // revision without hunting the My Pulse approval page. The yes is recorded
  // verbatim on the receipt. This is never a blanket auto-post: it binds one
  // draft, one revision, one fresh statement, under the Founder grant.
  let chatApproval = null;
  if (action === "muse_publish_chat_approved") {
    const a = body.chat_approval;
    const at = Date.parse(a?.approved_at || "");
    if (a?.decision !== "yes" || typeof a?.statement !== "string" ||
        !a.statement.trim() || a.statement.length > 200 ||
        !Number.isFinite(at) || at > Date.now() + 300000 || at < Date.now() - 86400000) {
      return fail("chat_approval_required", 409);
    }
    chatApproval = { channel: "founder_chat", decision: "yes",
      statement: a.statement.trim(), approved_at: new Date(at).toISOString() };
  }
  const ownDraft = () => db.from(drafts).select(managedFields).eq("id", id)
    .eq("clerk_user_id", owner).eq("destination", "pulse").eq("muse_revision", revision);
  const row = one(await ownDraft().maybeSingle());
  if (!row || !row.muse_request_id) return fail("draft_revision_not_found", 404);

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
  if (action === "muse_approve" || action === "muse_withdraw") {
    let grantId = null;
    if (action === "muse_approve") {
      grant = one(await db.from(grants).select("grant_id").eq("clerk_user_id", owner)
        .gt("expires_at", new Date().toISOString()).maybeSingle());
      if (!grant) return fail("muse_grant_required", 409);
      grantId = grant.grant_id;
    }
    const changed = one(await db.from(drafts).update({
      status: grantId ? "approved" : "pending_approval", muse_approved_grant: grantId,
      updated_at: new Date().toISOString(),
    }).eq("id", id).eq("clerk_user_id", owner).eq("destination", "pulse")
      .eq("muse_revision", revision).is("muse_claimed_at", null).is("muse_receipt", null)
      .select(managedFields).maybeSingle());
    if (!changed) return fail("publish_already_claimed", 409);
    return answer(statusOf(changed, grantId));
  }
  const direct = action === "muse_publish_now";
  if (row.muse_receipt) return answer(statusOf(row, grant?.grant_id));
  if (action === "muse_status" && !row.muse_claimed_at) return answer(statusOf(row, grant.grant_id));
  const expectedId = await plannedActivityId(owner, id, revision);

  async function persistReceipt(activity) {
    const verified = verifiedReceipt(activity, expectedId, owner, revision);
    if (!verified) return fail("provider_receipt_unverified", 503);
    const receipt = chatApproval ? { ...verified, chat_approval: chatApproval } : verified;
    const saved = one(await db.from(drafts).update({
      muse_receipt: receipt, status: receipt.status === "accepted" ? "posted" : "approved",
      posted_via: receipt.status === "accepted" ? "muse" : null, updated_at: new Date().toISOString(),
    }).eq("id", id).eq("clerk_user_id", owner).eq("muse_revision", revision)
      .is("muse_receipt", null).select(managedFields).maybeSingle());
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
  if (!direct && !chatApproval && (row.status !== "approved" || row.muse_approved_grant !== grant.grant_id)) return fail("draft_not_approved", 409);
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
    ? one(await db.from(drafts).update({status:"approved",muse_claimed_at:new Date().toISOString()})
      .eq("id",id).eq("clerk_user_id",owner).eq("destination","pulse").eq("muse_revision",revision)
      .is("muse_claimed_at",null).is("muse_receipt",null).select(managedFields).maybeSingle())
    : chatApproval && row.status === "pending_approval"
    // The recorded Founder chat yes approves and claims this exact revision
    // in one atomic update; a concurrent claim or revision change loses.
    ? one(await db.from(drafts).update({status:"approved",muse_approved_grant:grant.grant_id,muse_claimed_at:new Date().toISOString(),updated_at:new Date().toISOString()})
      .eq("id",id).eq("clerk_user_id",owner).eq("destination","pulse").eq("muse_revision",revision)
      .eq("status","pending_approval")
      .is("muse_claimed_at",null).is("muse_receipt",null).select(managedFields).maybeSingle())
    : one(await db.rpc("nbl_claim_muse_beat", {
      p_owner: owner, p_grant: grant.grant_id, p_draft: id, p_revision: revision,
    }));
  if (!claimed) {
    const current = one(await ownDraft().maybeSingle());
    return current?.muse_claimed_at ? answer(statusOf(current, grant?.grant_id), current.muse_receipt ? 200 : 202)
      : fail("approval_or_grant_changed", 409);
  }
  async function releaseBeforeSend() {
    // A failed chat-approved send returns the draft to pending: the yes was
    // for that attempt, and nothing stays approved without a receipt.
    const revert = chatApproval && row.status === "pending_approval"
      ? { muse_claimed_at: null, status: "pending_approval", muse_approved_grant: null }
      : { muse_claimed_at: null };
    one(await db.from(drafts).update(revert).eq("id", id)
      .eq("clerk_user_id", owner).eq("muse_revision", revision).is("muse_receipt", null));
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
  return persistReceipt(activity);
}
