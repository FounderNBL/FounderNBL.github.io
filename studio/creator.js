import {videoQuote,videoAttempt,retainPendingVideo,pendingVideo,clearPendingVideo,definitelyNotSubmitted,confirmedVideoBody} from "./nbl-video-intent.mjs";
(() => {
  "use strict";
  const STUDIO_API = "https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/nbl-studios";
  const BILLING_API = "https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/nbl-billing-link";
  const $ = (id) => document.getElementById(id);
  const els = {
    model: $("model"),
    modelInfo: $("modelInfo"), prompt: $("prompt"), imageUrl: $("imageUrl"),
    cost: $("quotedCost"), form: $("createForm"), createButton: $("createButton"),
    catalogStatus: $("catalogStatus"), createStatus: $("createStatus"),
    signIn: $("signIn"), accountStatus: $("accountStatus"), balance: $("balance"),
    buy: $("buyCredits"), refreshWallet: $("refreshWallet"),
    output: $("output"), jobStatus: $("jobStatus"), refreshJob: $("refreshJob")
  };
  const mediaKind = "video";
  let models = [],videoConfirmationReady=false,pending=null,pendingKey="";
  let token = null;
  let wallet = null;
  let founder = false;
  let accessKnown = false;
  function updateAccess(){
    for(const id of ["residentCommerce","residentQuote","residentReleaseNote","residentPricing"]) $(id).hidden=!accessKnown||founder;
    $("walletTitle").textContent=founder?"Founder access":"Your Studio Credits";
    els.refreshWallet.textContent=founder?"Refresh access":"Refresh wallet";
    els.signIn.hidden=!!token;
  }
  let latestTask = null;
  let latestKind = null;
  let latestStill = false;
  let pollTimer = null;
  let pollsLeft = 0;
  let creating = false, delivery = null, activeOwner = "", ownerListenerSet=false;
  const uncertainCheckoutOwners=new Set();
  const clearOutput = () => delivery ? delivery.clearGeneratedOutput(els.output) : els.output.replaceChildren();

  function setStatus(message, style = "") {
    els.createStatus.textContent = message;
    els.createStatus.className = "status " + style;
  }

  async function request(url, action, data = {}, signed = false, expectedOwner = null, requestId = null) {
    const headers = {"Content-Type": "application/json", "Accept": "application/json"};
    if (signed) {
      const bridge=window.NBLAccountBridge;
      const clerk=expectedOwner?await bridge?.getClerk?.():null;
      if(expectedOwner&&(!clerk?.isSignedIn||clerk.user?.id!==expectedOwner||activeOwner!==expectedOwner))throw new Error("Your NBL account changed.");
      const fresh = await bridge?.getToken?.();
      if(expectedOwner&&(!clerk?.isSignedIn||clerk.user?.id!==expectedOwner||activeOwner!==expectedOwner))throw new Error("Your NBL account changed.");
      if (!fresh) throw new Error("Sign in to your NBL account to continue.");
      headers.Authorization = "Bearer " + fresh;
    }
    if (action === "generate_confirmed") {
      if(!requestId)throw Error("Missing recoverable request ID.");
      headers["x-request-id"] = requestId;
    }
    const response = await fetch(url, {
      method: "POST", headers, cache: "no-store",
      body: JSON.stringify({action, ...data})
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || body.ok === false) {
      const messages = {
        sign_in_required: "Sign in to create with NBL Studios.",
        video_quote_changed:"The model price changed. No generation was submitted; refresh the quote.",
        video_confirmation_required:"Exact video quote, account and rights confirmation required.",
        submission_reconciliation_required:"This submission needs reconciliation. Check the existing job; do not generate a replacement.",
        insufficient_studio_credits: "Not enough Studio Credits for this generation.",
        start_image_required_for_model: "That model needs a starting image URL.",
        studios_generation_not_configured: "Studio generation isn't available right now.",
        generation_submission_failed: "The generation service couldn't accept this job.",
        job_not_found: "That job is unavailable for this account.",
        cash_evidence_required: "Still requires an eligible, settled Studio Credits purchase. No new generation was submitted.",
        quote_held: "Still could not verify funding and price for this clip. No new generation was submitted.",
        visual_consent_or_adult_verification_required: "Still requires independently verified adult access and separate visual consent.",
        still_funded_quote_required: "Still requires a verified quote and consent. No legacy generation was submitted.",
        still_held: "Protected Still video is not available yet."
      };
      const reason = body.reason || body.code || body.message;
      const error = new Error(messages[reason] || body.message || "NBL Studios is temporarily unavailable.");
      error.reason = reason;
      error.payload = body;
      throw error;
    }
    return body;
  }

  function priceFor(model) {
    return videoQuote(model,!!els.imageUrl.value.trim());
  }

  function selectedModel() {
    return models.find(m => m.model_key === els.model.value) || null;
  }

  function updateControls() {
    if(uncertainCheckoutOwners.has(activeOwner))els.buy.disabled=true;
    const selected = selectedModel();
    const quote=priceFor(selected);
    els.cost.textContent = quote===null ? "—" : String(quote);
    const needImage = selected?.requires_start_image === true;
    els.imageUrl.required = needImage;
    const withdraw=$("withdrawStill"); if(withdraw)withdraw.hidden=!(selected?.model_key==="muse_video_2_5"&&token&&accessKnown);
    const guide=selected?.model_key==="muse_video_2_5"&&selected?.metadata?.referenceRole==="guide";
    const label=document.querySelector('label[for="imageUrl"]');
    if(label)label.textContent=guide?"Reference image URL (optional; guides the scene)":"Starting image URL (optional unless required by model)";
    els.modelInfo.textContent = selected
      ? ((selected.duration_seconds ? selected.duration_seconds + "-second clip · " : "") +
         (founder ? (quote===null?"Founder · image required":"Founder · "+quote+" catalog credits (provider billed)") : (quote===null?"Starting image required":quote+" NBL Studios Credits")) +
         (needImage ? " · Starting image required" : ""))
      : "Choose a model to see its NBL Studios Credit cost.";
    els.createButton.disabled = creating || !!pending || !videoConfirmationReady || !selected || quote===null || !$("videoRights").checked || !token || !accessKnown || (!founder && (!wallet || Number(wallet.balanceCredits) < quote));
    if (!creating && !pending && selected && quote!==null && token && !founder && wallet && Number(wallet.balanceCredits) < quote) {
      setStatus("Your wallet needs more credits. Credit purchases are currently held for checkout verification.");
    }
  }

  function renderModels() {
    const current = els.model.value;
    const filtered = models.filter(m => m.media_kind === mediaKind);
    els.model.replaceChildren();
    els.model.append(new Option("Choose a production model", ""));
    filtered.forEach(m => els.model.append(new Option(m.display_name + (founder||!accessKnown ? "" : " · " + m.studio_credit_cost + " credits"), m.model_key)));
    if (filtered.some(m => m.model_key === current)) els.model.value = current;
    els.model.disabled = filtered.length === 0;
    updateControls();
  }

  async function loadCatalog() {
    try {
      const data = await request(STUDIO_API, "models");
      // Only video products belong in NBL Studios. Preserve the private image registry for other future products.
      videoConfirmationReady=data.videoConfirmationVersion===1;
      models = Array.isArray(data.models) ? data.models.filter(model => model.media_kind === "video") : [];
      els.catalogStatus.textContent = models.length + " catalog models"+(videoConfirmationReady?"":" · confirmed generation not yet released");
      renderModels();
    } catch (e) {
      els.catalogStatus.textContent = "Catalog unavailable. Please try later.";
      setStatus(e.message, "error");
    }
  }

  async function refreshWallet() {
    const owner=activeOwner;
    if (!token||!owner) return;
    try {
      const state = await request(STUDIO_API, "wallet", {}, true,owner);
      if(owner!==activeOwner)return;
      wallet = state.wallet;
      founder = state.founder === true;
      accessKnown=true; updateAccess(); renderModels();
      els.balance.textContent = founder ? "Founder" : String(Number(wallet?.balanceCredits || 0));
      els.accountStatus.textContent = founder ? "Founder production access" : "Available NBL Studios Credits";
      updateControls();
    } catch (e) {
      if(owner!==activeOwner)return;
      els.accountStatus.textContent = e.message;
      els.balance.textContent = "—";
      wallet = null; founder=false; accessKnown=false; updateAccess();
      updateControls();
    }
  }

  async function loadAccount() {
    const fallback = "https://accounts.newbeansland.org/sign-in";
    els.signIn.href = window.NBLAuthFlow?.accountPortalUrl?.("/sign-in", location.href) || fallback;
    try {
      const bridge = window.NBLAccountBridge;
      if (!bridge) throw new Error("NBL sign-in connection unavailable.");
      const clerk = await bridge.getClerk();
      token = await bridge.getToken();
      const owner = clerk?.isSignedIn ? String(clerk.user?.id||"") : "";
      if(activeOwner!==owner){clearPoll();clearOutput();latestTask=null;latestStill=false;wallet=null;founder=false;accessKnown=false;pending=null;pendingKey="";els.balance.textContent="—";els.refreshJob.hidden=true;activeOwner=owner;}
      if(owner){try{const a=await videoAttempt(owner,crypto.randomUUID());if(activeOwner===owner){pendingKey=a.key;pending=pendingVideo(sessionStorage,pendingKey);if(pending){latestTask=pending.taskId;latestStill=false;els.refreshJob.hidden=false;els.jobStatus.textContent="Recover an existing submission. Do not create a replacement until it is verified.";}}}catch{}}
      if(clerk&&!ownerListenerSet){ownerListenerSet=true;clerk.addListener?.(()=>{if(String(clerk.isSignedIn?clerk.user?.id||"": "")!==activeOwner){clearPoll();clearOutput();latestTask=null;latestStill=false;token=null;wallet=null;founder=false;accessKnown=false;activeOwner="";pending=null;pendingKey="";els.balance.textContent="—";els.refreshJob.hidden=true;updateAccess();updateControls();void loadAccount();}});}
      if (!clerk?.isSignedIn || !token) {
        token=null; founder=false; accessKnown=false; updateAccess();
        els.accountStatus.textContent = "Sign in to see your credit wallet and submit creations.";
        els.balance.textContent = "—";
      } else {
        els.signIn.hidden = true;
        els.accountStatus.textContent = "Signed in · Loading credits…";
        await refreshWallet();
      }
    } catch (e) {
      els.accountStatus.textContent = e.message;
    }
    updateControls();
  }

  function clearPoll() {
    if (pollTimer !== null) window.clearTimeout(pollTimer);
    pollTimer = null;
  }

  async function checkJob() {
    if (!latestTask) return;
    clearPoll();
    const t=latestTask,owner=activeOwner,protectedJob=latestStill;
    const bridge=window.NBLAccountBridge;let clerk;
    const valid=()=>!!owner&&clerk?.isSignedIn&&clerk.user?.id===owner&&owner===activeOwner&&t===latestTask&&protectedJob===latestStill;
    try {
      clerk=await bridge.getClerk();
      if(!valid())return;
      const result = await request(STUDIO_API, protectedJob?"still_job_status":"my_creation_status", {taskId: t}, true,owner);
      if(!valid())return;
      const state = (protectedJob?result.state:result.status) || "running";
      if(pending?.taskId===t){clearPendingVideo(sessionStorage,pendingKey,t);pending=null;updateControls();}
      if (result.wallet) {
        wallet = result.wallet;
        els.balance.textContent = founder ? "Founder" : String(Number(wallet.balanceCredits || 0));
        updateControls();
      }
      if (state === "succeeded") {
        delivery=await import("/studio/still-save-generated.mjs?v=20261229-still-funded");
        if(!valid())return;
        await delivery.renderOwnedStudioResult(els.output,{taskId:t,kind:"video",getToken:()=>bridge.getToken(),isCurrent:valid,downloadAction:protectedJob?"still_download":"my_creation_download"});
        if(!valid())return;
        els.jobStatus.textContent = "Finished. Save your existing creation now.";
        els.refreshJob.hidden = true;
        return;
      }
      els.jobStatus.textContent = latestStill&&state==="held"?"Still is waiting for a verified receipt. No replacement will be generated.":"Your job is " + state + ".";
      if (pollsLeft-- > 0) pollTimer = window.setTimeout(checkJob, 10000);
      else els.jobStatus.textContent += " Check status again when you're ready.";
    } catch (e) {
      if(!valid())return;
      els.refreshJob.hidden=false;
      els.jobStatus.textContent = e.reason === "generation_failed"
        ? "Generation failed. Any reserved credits should be refunded; refresh your wallet to confirm."
        : e.message;
      if (e.reason === "generation_failed"){if(pending?.taskId===t){clearPendingVideo(sessionStorage,pendingKey,t);pending=null;updateControls();}await refreshWallet();}
      else if(pending?.taskId===t)els.jobStatus.textContent="Existing submission unconfirmed. Check again or open My Videos. No replacement is sent."
    }
  }

  async function submit(e) {
    e.preventDefault();
    if (creating||pending||!videoConfirmationReady) return;
    const model = selectedModel(), submittedOwner=activeOwner;
    if (!model || !token || !submittedOwner||!$("videoRights").checked) return;
    const promptText = els.prompt.value.trim();
    if (!promptText) return setStatus("Describe your scene before creating.", "error");
    const promptImage = els.imageUrl.value.trim();
    if (promptImage && !/^https:\/\//i.test(promptImage)) return setStatus("Starting image URL must use HTTPS.", "error");
    const quoted=priceFor(model);
    if(quoted===null)return setStatus("Verify the model price and required starting image.","error");
    if(!founder&&(!wallet||!Number.isSafeInteger(wallet.balanceCredits)||wallet.balanceCredits<quoted))return setStatus("Your wallet does not have the verified Studio Credits.","error");
    let attempt=null;
    const submitConfirmed=async()=>{
      if(!window.confirm(founder?"Create this "+model.duration_seconds+" second video? Provider billing applies; catalog quote "+quoted+" credits.": "Create this "+model.duration_seconds+" second video for exactly "+quoted+" NBL Studios Credits?"))return {cancelled:true};
      if(activeOwner!==submittedOwner)return {cancelled:true};
      attempt=await videoAttempt(submittedOwner,crypto.randomUUID());
      if(activeOwner!==submittedOwner)return {cancelled:true};
      retainPendingVideo(sessionStorage,attempt);pendingKey=attempt.key;pending=attempt;latestTask=attempt.taskId;latestStill=false;
      return request(STUDIO_API,"generate_confirmed",confirmedVideoBody({modelKey:model.model_key,promptText,promptImage,price:quoted,billingMode:founder?"provider":"studio"}),true,submittedOwner,attempt.requestId);
    };
    creating = true;
    updateControls();
    setStatus(model.model_key==="muse_video_2_5"?"Checking Still consent and price…":"Submitting your creation…");
    try {
      let result, protectedStill=false;
      if(model.model_key==="muse_video_2_5"){
        const still=await import("/studio/still-paid-video.mjs?v=20261229-funded");
        const call=(action,fields)=>request(STUDIO_API,action,fields,true,submittedOwner);
        const mode=await still.readStillMode(call);
        if(submittedOwner!==activeOwner)return;
        if(mode.mode==="protected"){
          protectedStill=true;
          result=await still.createStillVideo(call,{status:mode.status,prompt:promptText,reference:promptImage,ask:message=>window.confirm(message)});
          if(result.cancelled){setStatus("Cancelled. No generation was submitted.");return;}
        }else{
          // Explicit held mode preserves the existing legacy product, never a retry after paid confirmation.
          result=await submitConfirmed();
        }
      }else result=await submitConfirmed();
      if(submittedOwner!==activeOwner)return;
      if(result.cancelled){setStatus("Cancelled. No generation was submitted.");return;}
      if (!result.taskId||attempt&&result.taskId!==attempt.taskId) throw new Error("Submission receipt could not be verified.");
      if(attempt){clearPendingVideo(sessionStorage,attempt.key,attempt.taskId);pending=null;}
      latestTask = result.taskId;
      latestKind = mediaKind;
      latestStill=protectedStill;
      clearOutput();
      els.jobStatus.textContent = "Submitted. Waiting for production…";
      els.refreshJob.hidden = false;
      if (result.wallet) {
        wallet = result.wallet;
        els.balance.textContent = founder ? "Founder" : String(Number(wallet.balanceCredits || 0));
      }
      if(protectedStill&&result.state==="uncertain"){
        setStatus("Submission receipt uncertain. Check this existing job; do not create a replacement.","error");
        els.jobStatus.textContent="Waiting for Still receipt. No automatic retry.";
        pollsLeft=0;await refreshWallet();return;
      }
      setStatus(protectedStill?"Still submitted. 40 credits reserved.":founder?"Generation submitted.":"Generation submitted. Reserved " + Number(result.chargedStudioCredits || 0) + " credits.", "success");
      if(protectedStill)await refreshWallet();
      if(submittedOwner!==activeOwner)return;
      pollsLeft = protectedStill?6:36;
      pollTimer = window.setTimeout(checkJob, 8000);
    } catch (error) {
      if(submittedOwner!==activeOwner)return;
      if(attempt&&pending?.taskId===attempt.taskId){if(definitelyNotSubmitted(error.reason)){clearPendingVideo(sessionStorage,attempt.key,attempt.taskId);pending=null;latestTask=null;els.refreshJob.hidden=true;}else{els.refreshJob.hidden=false;els.jobStatus.textContent="Recover the existing submission in My Videos. No automatic replacement.";setStatus("Submission unconfirmed; check this existing job before generating again.","error");return;}}
      setStatus(error.message, "error");
      if (error.reason === "insufficient_studio_credits") await refreshWallet();
    } finally {
      creating = false;
      updateControls();
    }
  }

  async function buyCredits() {
    const owner=activeOwner;
    if(founder||!accessKnown)return;
    if(!owner||uncertainCheckoutOwners.has(owner))return;
    els.buy.disabled = true;
    setStatus("Checking secure Studios checkout…");
    try {
      const result = await request(BILLING_API, "checkout", {plan: "studios_500"}, true,owner);
      if(owner!==activeOwner)return;
      const url = new URL(String(result.checkoutUrl || ""));
      if (url.protocol !== "https:" || !["checkout.stripe.com", "buy.stripe.com"].includes(url.hostname)) throw new Error("Checkout destination was not verified.");
      window.location.assign(url.href);
    } catch (error) {
      if(owner!==activeOwner)return;
      if(error.reason==="STUDIOS_CHECKOUT_UNCONFIRMED"){
        uncertainCheckoutOwners.add(owner);
        setStatus("Checkout could not be confirmed. No payment was submitted by NBL. Do not start another checkout; contact support to recover it.","error");
      }else setStatus(["PRICE_CHECKOUT_HELD","STUDIOS_CHECKOUT_HELD"].includes(error.reason)
        ? "New credit purchases are temporarily held while NBL verifies checkout. No payment was started."
        : error.message, "error");
    } finally {
      els.buy.disabled = uncertainCheckoutOwners.has(activeOwner);
    }
  }

  const clearRights=()=>{$("videoRights").checked=false;updateControls();};
  els.model.addEventListener("change", clearRights);
  els.imageUrl.addEventListener("input", clearRights);
  els.prompt.addEventListener("input",clearRights);
  $("videoRights").addEventListener("change", updateControls);
  els.form.addEventListener("submit", submit);
  els.refreshWallet.addEventListener("click", refreshWallet);
  els.refreshJob.addEventListener("click", checkJob);
  els.buy.addEventListener("click", buyCredits);
  $("withdrawStill")?.addEventListener("click",async ()=>{
    const owner=activeOwner,button=$("withdrawStill");if(!owner||!token||button.disabled)return;button.disabled=true;
    try{const still=await import("/studio/still-paid-video.mjs?v=20261229-funded");
      const r=await still.withdrawStillVisual((action,fields)=>request(STUDIO_API,action,fields,true,owner),{ask:m=>window.confirm(m)});
      if(owner!==activeOwner)return;
      if(r.revoked){clearPoll();clearOutput();latestTask=null;latestStill=false;els.refreshJob.hidden=true;setStatus("Still visual consent withdrawn. Existing jobs won't regenerate.");}
    }catch(e){if(owner===activeOwner)setStatus(e.message,"error");}finally{button.disabled=false;}
  });
  void Promise.all([loadCatalog(), loadAccount()]);
})();

