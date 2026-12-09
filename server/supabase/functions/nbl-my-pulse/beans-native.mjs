// Explicit, signed-in resident orders only. Never callable with an external Muse key.
// Reuse existing private draft storage and the revision/receipt contract. A direct Beans
// operation is identified by muse_revision != null and muse_request_id == null; Muse
// drafts always have a request ID. Legacy field names are retained to avoid a migration.
import { boundRevision, digest, plannedActivityId, verifiedReceipt } from "./muse-model.mjs";
const fields = "id,clerk_user_id,body,status,muse_revision,muse_request_id,muse_claimed_at,muse_receipt";
const table = "nbl_pulse_drafts";
function one(result) {
  if (result.error) throw new Error("beans_pulse_storage_unavailable");
  return result.data;
}
export async function directOrderId(owner, caption) {
  const hex = await digest(JSON.stringify(["beans-direct-text-v1", owner, caption]));
  return hex.slice(0,8)+"-"+hex.slice(8,12)+"-4"+hex.slice(13,16)+"-8"+hex.slice(17,20)+"-"+hex.slice(20,32);
}
export async function handleBeansPulse(req, body, { db, identity, reply, residentStream }) {
  const answer = (value, status=200) => reply(req, {ok:status<400,...value}, status);
  const fail = (reason, status=400) => answer({reason},status);
  const owner = await identity(req);
  if (!owner) return fail("sign_in_required",401);
  // The request is the exact final content, not a model interpretation or an instruction
  // from a third party. An authenticated member can issue this one-time order for self.
  if (Object.keys(body).some(k => !["action","caption"].includes(k)) ||
      typeof body.caption!=="string" || !body.caption.trim() || body.caption.length>1500)
    return fail("invalid_explicit_pulse_order");
  const caption=body.caption;
  const id=await directOrderId(owner,caption);
  const revision=await boundRevision("",caption,null,null);
  const expectedId=await plannedActivityId(owner,id,revision);
  const own=()=>db.from(table).select(fields).eq("id",id).eq("clerk_user_id",owner)
    .eq("muse_revision",revision).is("muse_request_id",null);
  const pending=()=>answer({status:"receipt_pending",order_id:id,revision,receipt:null},202);
  const receiptResponse=row=>answer({status:row.muse_receipt.status,order_id:id,revision,receipt:row.muse_receipt});
  let row=one(await own().maybeSingle());
  if (row?.muse_receipt) return receiptResponse(row);
  // Use exactly the resident-scoped Stream identity, never a server admin token.
  const client=await residentStream(req,owner);
  try {
    async function reconcile(activity) {
      const receipt=verifiedReceipt(activity,expectedId,owner,revision);
      if (!receipt) return pending();
      const saved=one(await db.from(table).update({
        muse_receipt:receipt,status:receipt.status==="accepted"?"posted":"approved",
        updated_at:new Date().toISOString()
      }).eq("id",id).eq("clerk_user_id",owner).eq("muse_revision",revision)
        .is("muse_request_id",null).is("muse_receipt",null).select(fields).maybeSingle());
      const current=saved??one(await own().maybeSingle());
      return current?.muse_receipt?receiptResponse(current):pending();
    }
    if (row) {
      // An existing operation may have sent bytes. Read by deterministic ID, never post again.
      let activity;
      try { activity=(await client.getActivity({id:expectedId})).activity; }
      catch { return pending(); }
      return reconcile(activity);
    }
    const created=await db.from(table).insert({
      id,clerk_user_id:owner,title:"",body:caption,kind:"beat",destination:"pulse",
      status:"approved",muse_revision:revision,muse_claimed_at:new Date().toISOString()
    }).select(fields).single();
    if (created.error) {
      row=one(await own().maybeSingle());
      if (row?.muse_receipt) return receiptResponse(row);
      if (row) return pending();
      throw new Error("beans_pulse_storage_unavailable");
    }
    // This row is an atomic claim. A timeout after claim never starts a second provider write.
    let activity;
    try {
      activity=(await client.feed("user",owner).addActivity({
        id:expectedId,type:"post",text:caption,visibility:"public",attachments:[],
        custom:{nbl_muse_revision:revision,nbl_operator:"beans"}
      })).activity;
    } catch { return pending(); }
    return reconcile(activity);
  } finally { try { await client.disconnectUser(); } catch {} }
}

// Native saved drafts: exact visible content, authenticated resident, no external grant.
export async function handleNativeDraft(req, body, {db,identity,reply,residentStream}) {
  const answer=(value,status=200)=>reply(req,{ok:status<400,...value},status);
  const fail=(reason,status=400)=>answer({reason},status);
  const owner=await identity(req);
  if(!owner)return fail("sign_in_required",401);
  const {draft_id:id,expected_updated_at:version}=body;
  if(Object.keys(body).some(k=>!["action","draft_id","expected_updated_at"].includes(k))||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id||"")||
    typeof version!=="string"||!Number.isFinite(Date.parse(version)))return fail("invalid_draft");
  const columns=fields+",title,kind,destination,image_url,updated_at";
  const own=()=>db.from(table).select(columns).eq("id",id).eq("clerk_user_id",owner)
    .eq("destination","pulse").is("muse_request_id",null);
  let row=one(await own().maybeSingle());
  if(!row)return fail("draft_not_found",404);
  const pending=()=>answer({status:"receipt_pending",draft_id:id,receipt:null},202);
  const receiptResponse=r=>answer({status:r.muse_receipt.status,draft_id:id,receipt:r.muse_receipt});
  if(row.muse_receipt)return receiptResponse(row);
  if(!row.muse_revision&&row.updated_at!==version)return fail("draft_changed",409);
  if(!row.muse_revision&&!["draft","pending_approval","approved"].includes(row.status))return fail("draft_not_publishable",409);
  if(typeof row.body!=="string"||!row.body.trim()||row.body.length>1500)return fail("invalid_caption");
  let image=null;
  if(row.image_url){
    try{const u=new URL(row.image_url);if(u.protocol!=="https:"||!u.hostname.endsWith(".stream-io-cdn.com")||u.username||u.password)throw Error();image=u.href;}
    catch{return fail("image_upload_required",409);}
  }
  if(!["beat","image"].includes(row.kind))return fail("unsupported_draft_kind",409);
  const revision=await boundRevision(row.title,row.body,image?"image/url":null,image);
  if(row.muse_revision&&row.muse_revision!==revision)return fail("draft_changed",409);
  const expectedId=await plannedActivityId(owner,id,revision);
  const client=await residentStream(req,owner);
  try{
    async function reconcile(activity){
      const receipt=verifiedReceipt(activity,expectedId,owner,revision);
      if(!receipt)return pending();
      const saved=one(await db.from(table).update({muse_receipt:receipt,status:receipt.status==="accepted"?"posted":"approved",updated_at:new Date().toISOString()})
        .eq("id",id).eq("clerk_user_id",owner).eq("muse_revision",revision).is("muse_request_id",null).is("muse_receipt",null).select(columns).maybeSingle());
      const current=saved??one(await own().maybeSingle());
      return current?.muse_receipt?receiptResponse(current):pending();
    }
    if(row.muse_claimed_at){
      let activity;try{activity=(await client.getActivity({id:expectedId})).activity;}catch{return pending();}
      return reconcile(activity);
    }
    if(row.muse_revision)return fail("draft_not_publishable",409);
    let claim=db.from(table).update({muse_revision:revision,muse_claimed_at:new Date().toISOString(),status:"approved"})
      .eq("id",id).eq("clerk_user_id",owner).eq("destination","pulse").eq("updated_at",version)
      .eq("body",row.body).eq("title",row.title).eq("kind",row.kind).eq("status",row.status)
      .is("muse_request_id",null).is("muse_revision",null).is("muse_claimed_at",null).is("muse_receipt",null);
    claim=row.image_url==null?claim.is("image_url",null):claim.eq("image_url",row.image_url);
    const claimed=one(await claim.select(columns).maybeSingle());
    if(!claimed){
      row=one(await own().maybeSingle());
      return row?.muse_receipt?receiptResponse(row):row?.muse_claimed_at?pending():fail("draft_changed",409);
    }
    let activity;
    try{activity=(await client.feed("user",owner).addActivity({id:expectedId,type:"post",text:row.body,visibility:"public",
      attachments:image?[{type:"image",image_url:image,custom:{}}]:[],custom:{nbl_muse_revision:revision,nbl_operator:"beans"}})).activity;}
    catch{return pending();}
    return reconcile(activity);
  }finally{try{await client.disconnectUser();}catch{}}
}
