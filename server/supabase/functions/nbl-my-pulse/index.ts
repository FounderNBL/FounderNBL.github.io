// NBL Pulse — My Pulse backend: real Beans permissions + resident drafts.
//
// Founder rules 2 and 3 (2026-12-01). One function, two tables, no other
// job: per-resident, per-account Beans permission records and the
// resident's own saved drafts. Service-role only: the tables revoke all
// from public/anon/authenticated (see the 20261201 migration), so the
// browser can never read or write another resident's rows; every action
// below also filters by the Clerk user id from the verified JWT.
//
// Permissions: permissions_get / permissions_set. Defaults are false
// (publish "Always asks", spend "Never"). background_check allowed=true
// is REFUSED (background_not_available): no background worker exists, so
// no record may ever claim Beans monitors in the background. Toggling one
// row never touches another row.
//
// Drafts: drafts_list / drafts_save / drafts_delete / drafts_mark_posted.
// Existing resident draft actions remain separate from the Founder-approved
// Muse route. Only that route may claim a revision and record a provider receipt.
// The separate Founder-only GitHub workflow (PR #12) retains its own authority.
//
// Mirrors server/supabase/functions/nbl-meta-business/index.ts exactly:
// Clerk JWT via jose + JWKS, same CORS allowlist, server-side secrets
// only, no token/secret returned to the browser or logged.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5.9.6";

import { draftFields, founderRole, handleMuse, museActions, readRequest } from "./muse.mjs";
import { handleBeansPulse, handleNativeDraft } from "./beans-native.mjs";

async function streamClient() {
  const key = Deno.env.get("STREAM_API_KEY") || "";
  const secret = Deno.env.get("STREAM_API_SECRET") || "";
  if (!key || !secret) throw new Error("stream_configuration_unavailable");
  const { StreamClient } = await import("npm:@stream-io/node-sdk@0.7.40");
  return new StreamClient(key, secret);
}

const BASE = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const ISSUER = "https://clerk.newbeansland.org";
const JWKS = createRemoteJWKSet(new URL(ISSUER + "/.well-known/jwks.json"));
const db = createClient(BASE, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });
const ALLOWED = new Set(["https://newbeansland.org", "https://www.newbeansland.org", "https://foundernbl.github.io"]);

// The same Clerk-bound session route and user-level Feeds SDK as the existing Pulse UI.
async function residentStream(req: Request, owner: string) {
  const response=await fetch(BASE+"/functions/v1/nbl-stream",{
    method:"POST",headers:{authorization:req.headers.get("authorization")||"","content-type":"application/json"},
    body:JSON.stringify({action:"session"}),signal:AbortSignal.timeout(15000)
  });
  const value=await response.json().catch(()=>null);
  if(!response.ok||value?.ok!==true||value?.user?.id!==owner||
     typeof value.key!=="string"||typeof value.token!=="string")throw new Error("pulse_identity_unverified");
  const {FeedsClient}=await import("npm:@stream-io/feeds-client@2.9.0");
  const client=new FeedsClient(value.key,{timeout:6500});
  await client.connectUser({id:owner,name:value.user.name||"NBL member"},value.token);
  return client;
}
const PROVIDERS = new Set(["pulse", "instagram", "facebook", "tiktok", "gmail"]);
const CAPABILITIES = new Set(["read_messages", "draft_replies", "prepare_posts", "publish", "spend", "background_check"]);
const DRAFT_KINDS = new Set(["beat", "short", "reel", "image", "video"]);
const DRAFT_SAVE_STATUSES = new Set(["draft", "pending_approval", "approved"]);

function reply(req: Request, value: unknown, status = 200) {
  const o = (req.headers.get("origin") || "").replace(/\/$/, "");
  const headers: Record<string, string> = {
    "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "vary": "origin",
    "access-control-allow-methods": "POST,GET,OPTIONS", "access-control-allow-headers": "authorization,content-type"
  };
  if (ALLOWED.has(o)) headers["access-control-allow-origin"] = o;
  return new Response(JSON.stringify(value), { status, headers });
}

async function identity(req: Request) {
  const auth = req.headers.get("authorization") || "";
  if (!auth.toLowerCase().startsWith("bearer ")) return "";
  try {
    const { payload } = await jwtVerify(auth.slice(7).trim(), JWKS, { issuer: ISSUER });
    return typeof payload.sub === "string" && /^user_[a-z0-9_-]+$/i.test(payload.sub) ? payload.sub : "";
  } catch { return ""; }
}

function bad(reason: string, status = 400) {
  return { ok: false, reason };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    const response = reply(req, {}, 200);
    return new Response(null, { status: 204, headers: response.headers });
  }
  if (req.method === "GET") {
    return reply(req, { ok: true, service: "nbl_my_pulse" });
  }
  if (req.method !== "POST") return reply(req, { ok: false, reason: "method_not_allowed" }, 405);
  const o = (req.headers.get("origin") || "").replace(/\/$/, "");
  if (o && !ALLOWED.has(o)) return reply(req, { ok: false, reason: "origin_not_allowed" }, 403);
  let body;
  try { body = await readRequest(req); }
  catch { return reply(req, { ok: false, reason: "request_too_large" }, 413); }
  const action = String(body?.action || "");
  if (!museActions.has(action) && !["permissions_get", "permissions_set", "drafts_list", "drafts_save", "drafts_delete", "drafts_mark_posted", "beans_publish_text", "drafts_publish"].includes(action)) {
    return reply(req, { ok: false, reason: "unknown_action" }, 400);
  }
  try {
    if (museActions.has(action)) return await handleMuse(req, body, { db, identity, reply, streamClient });
    if (action === "drafts_publish") return await handleNativeDraft(req,body,{db,identity,reply,residentStream});
    if (action === "beans_publish_text") return await handleBeansPulse(req,body,{db,identity,reply,residentStream});
    const userId = await identity(req);
    if (!userId) return reply(req, { ok: false, reason: "sign_in_required" }, 401);

    if (action === "permissions_get") {
      const rows = await db.from("nbl_beans_permissions")
        .select("provider,account_ref,capability,allowed,updated_at")
        .eq("clerk_user_id", userId).order("provider").order("capability");
      if (rows.error) throw new Error("my_pulse_storage_unavailable");
      return reply(req, { ok: true, permissions: rows.data || [] });
    }

    if (action === "permissions_set") {
      const provider = String(body?.provider || "");
      const accountRef = String(body?.account_ref || "");
      const capability = String(body?.capability || "");
      const allowed = body?.allowed;
      if (!PROVIDERS.has(provider)) return reply(req, bad("invalid_provider"));
      if (!accountRef || accountRef.length > 200) return reply(req, bad("invalid_account"));
      if (!CAPABILITIES.has(capability)) return reply(req, bad("invalid_capability"));
      if (typeof allowed !== "boolean") return reply(req, bad("invalid_allowed"));
      // No background worker exists: never record background monitoring.
      if (capability === "background_check" && allowed === true) {
        return reply(req, bad("background_not_available"));
      }
      const saved = await db.from("nbl_beans_permissions").upsert({
        clerk_user_id: userId, provider, account_ref: accountRef,
        capability, allowed, updated_at: new Date().toISOString(),
      }, { onConflict: "clerk_user_id,provider,account_ref,capability" })
        .select("provider,account_ref,capability,allowed,updated_at").maybeSingle();
      if (saved.error) throw new Error("my_pulse_storage_unavailable");
      return reply(req, { ok: true, permission: saved.data });
    }

    if (action === "drafts_list") {
      const rows = await db.from("nbl_pulse_drafts")
        .select(draftFields)
        .eq("clerk_user_id", userId).is("muse_request_id", null).order("updated_at", { ascending: false }).limit(50);
      if (rows.error) throw new Error("my_pulse_storage_unavailable");
      return reply(req, { ok: true, drafts: rows.data || [], can_manage_muse: false });
    }

    if (action === "drafts_save") {
      const id = typeof body?.id === "string" && body.id ? body.id : null;
      const title = String(body?.title || "").slice(0, 200);
      const draftBody = String(body?.body || "");
      const kind = String(body?.kind || "");
      const destination = String(body?.destination || "pulse");
      const imageUrl = typeof body?.image_url === "string" && body.image_url ? body.image_url : null;
      const imageSource = String(body?.image_source || "none");
      const status = String(body?.status || "draft");
      if (!draftBody.trim() || draftBody.length > 1500) return reply(req, bad("invalid_body"));
      if (!DRAFT_KINDS.has(kind)) return reply(req, bad("invalid_kind"));
      if (!PROVIDERS.has(destination)) return reply(req, bad("invalid_destination"));
      if (imageUrl && (!imageUrl.startsWith("https://") || imageUrl.length > 2000)) return reply(req, bad("invalid_image_url"));
      if (!["provided", "generated", "none"].includes(imageSource)) return reply(req, bad("invalid_image_source"));
      // "posted" is never settable here: only drafts_mark_posted moves a
      // draft to posted, and only with posted_via "browser".
      if (!DRAFT_SAVE_STATUSES.has(status)) return reply(req, bad("invalid_status"));
      const row = {
        clerk_user_id: userId, title, body: draftBody, kind, destination,
        image_url: imageUrl, image_source: imageSource, status,
        updated_at: new Date().toISOString(),
      };
      if (id) {
        const owned = await db.from("nbl_pulse_drafts").select("id").eq("id", id).eq("clerk_user_id", userId).is("muse_revision", null).maybeSingle();
        if (owned.error) throw new Error("my_pulse_storage_unavailable");
        if (!owned.data) return reply(req, { ok: false, reason: "draft_not_found" }, 404);
        const updated = await db.from("nbl_pulse_drafts").update(row).eq("id", id).eq("clerk_user_id", userId).is("muse_revision", null)
          .select(draftFields).maybeSingle();
        if (updated.error) throw new Error("my_pulse_storage_unavailable");
        return reply(req, { ok: true, draft: updated.data });
      }
      const created = await db.from("nbl_pulse_drafts").insert(row)
        .select(draftFields).maybeSingle();
      if (created.error) throw new Error("my_pulse_storage_unavailable");
      return reply(req, { ok: true, draft: created.data });
    }

    if (action === "drafts_delete") {
      const id = String(body?.id || "");
      if (!id) return reply(req, bad("invalid_draft"));
      const deleted = await db.from("nbl_pulse_drafts").delete().eq("id", id).eq("clerk_user_id", userId).is("muse_revision", null).select("id").maybeSingle();
      if (deleted.error) throw new Error("my_pulse_storage_unavailable");
      if (!deleted.data) return reply(req, { ok: false, reason: "draft_not_found" }, 404);
      return reply(req, { ok: true });
    }

    if (action === "drafts_mark_posted") {
      const id = String(body?.id || "");
      const postedVia = String(body?.posted_via || "");
      if (!id) return reply(req, bad("invalid_draft"));
      // There is no direct server publish API. Only the resident's own
      // browser confirmation, or a receipt from the existing PR #12
      // Founder-only publish workflow, may mark a draft posted.
      if (postedVia !== "browser" && postedVia !== "workflow") return reply(req, bad("server_publish_unavailable"));
      const owned = await db.from("nbl_pulse_drafts").select("id,status").eq("id", id).eq("clerk_user_id", userId).is("muse_revision", null).maybeSingle();
      if (owned.error) throw new Error("my_pulse_storage_unavailable");
      if (!owned.data) return reply(req, { ok: false, reason: "draft_not_found" }, 404);
      if (owned.data.status !== "approved") return reply(req, bad("draft_not_approved"));
      const updated = await db.from("nbl_pulse_drafts").update({ status: "posted", posted_via: postedVia, updated_at: new Date().toISOString() })
        .eq("id", id).eq("clerk_user_id", userId).is("muse_revision", null)
        .select(draftFields).maybeSingle();
      if (updated.error) throw new Error("my_pulse_storage_unavailable");
      return reply(req, { ok: true, draft: updated.data });
    }

    return reply(req, { ok: false, reason: "unknown_action" }, 400);
  } catch (error) {
    console.error("nbl-my-pulse request failed");
    return reply(req, { ok: false, reason: "my_pulse_unavailable" }, 503);
  }
});
