(()=>{
  "use strict";
  // Read callback before the account page cleans the query string. No OAuth tokens are stored here.
  const stillReturnStatus=new URLSearchParams(location.search).get("connect");
  const stillResumeKey="nbl.still.oauth-return.v1";
  // Shared NBL Infinity audio loads only on real reply events. Missing asset stays silent.
  if(!document.querySelector('script[data-nbl-infinity]')){
    const soundScript=document.createElement("script");
    soundScript.dataset.nblInfinity="true";
    soundScript.src="/nbl-infinity-sound.js?v=20261019";
    document.head.appendChild(soundScript);
  }
  const path=(location.pathname||"/").replace(/\/+/g,"/");
  const room=(()=>{
    if(path==="/"||/\/index\.html$/.test(path)||/\/home\.html$/.test(path)) return {label:"Stories · Questions · Worlds",key:"home"};
    if(/\/university(?:\.html)?$/.test(path)||/\/verify-credential\.html$/.test(path)||/\/university-thank-you\.html$/.test(path)) return {label:"NBL Unreasonable Doubts",key:"university"};
    if(/\/books\.html$/.test(path)||/\/people-zoo/.test(path)||/\/doctor-rocketship/.test(path)) return {label:"NBL Books",key:"books"};
    if(/\/clothing\.html$/.test(path)) return {label:"NBL Clothing Co.",key:"clothing"};
    if(/\/nbl-kids\.html$/.test(path)) return {label:"NBL Kids",key:"kids"};
    if(/\/shanique\.html$/.test(path)) return {label:"Shanique Washington",key:"her"};
    if(/\/stories\.html$/.test(path)) return {label:"TV & Film",key:"stories"};
    if(/\/studio\/?(?:index\.html)?$/.test(path)) return {label:"NBL Music Productions",key:"studio"};
    if(/\/studios\.html$/.test(path)||/\/studio\/creator\.html$/.test(path)) return {label:"NBL Studios",key:"studios"};
    if(/\/customer-bank\.html$/.test(path)) return {label:"NBL Account Center",key:"bank"};
    if(/\/(?:pricing|vault)\.html$/.test(path)) return {label:"NBL Vault & Pricing",key:"pricing"};
    if(/\/founder-office\.html$/.test(path)) return {label:"Founder’s Office",key:"office"};
    if(/\/about\.html$/.test(path)||/\/jamel-hawkins\.html$/.test(path)) return {label:"About NBL",key:"about"};
    if(/\/account\.html$/.test(path)) return {label:"My NBL Account",key:"account"};
    if(/\/search\.html$/.test(path)) return {label:"Search New Beansland",key:"search"};
    if(/\/privacy\.html$/.test(path)||/\/terms\.html$/.test(path)||/\/account-deletion\.html$/.test(path)||/\/nbl-chat-/.test(path)) return {label:"NBL Services Legal",key:"legal"};
    return {label:"Stories · Questions · Worlds",key:""};
  })();

  const nav=[
    ["home","Home","/",false],
    ["university","Learning","/university.html",false],
    ["books","Books","/books.html",false],
    ["clothing","Clothing","https://new-beansland.myshopify.com",true],
    ["kids","NBL Kids","/nbl-kids.html",false],
    ["stories","TV & Film","/stories.html",false],
    ["studio","NBL Music Productions","/studio/",false],
    ["studios","NBL Studios","/studios.html",false],
    ["bank","NBL Account Center","/customer-bank.html",false],
    ["pricing","Account & Pricing","/customer-bank.html",false],
    ["office","Founder’s Office","/founder-office.html",false],
    ["search","Search","#nbl-search",false]
  ];

  const NBL_CHAT_PLUS_API="https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/nbl-foundation-runtime";
  const NBL_CORE_API="https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/nbl-core";
  const NBL_CHAT_GATEWAY_API=NBL_CORE_API;
  const NBL_ACCOUNT_STORE_API="https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/nbl-account";
  const NBL_SEARCH_API=`${NBL_CORE_API}/search`;
  const NBL_BEANS_WEB_API=`${NBL_CORE_API}/chat`;
  const NBL_PRODUCT_PLANS=window.NBL_PRODUCT_PLANS;
  const NBL_CLERK_PUBLISHABLE_KEY="pk_live_Y2xlcmsubmV3YmVhbnNsYW5kLm9yZyQ";
  const NBL_ACCOUNT_PORTAL="https://accounts.newbeansland.org";
  let nblClerkPromise=null;
  let nblClerk=null;

  const safeReturnUrl=(href=location.href)=>{
    let url;
    try{
      url=new URL(href,location.href);
    }catch{
      url=new URL("/",location.origin);
    }
    if(!["http:","https:"].includes(url.protocol)||url.origin!==location.origin){
      url=new URL("/",location.origin);
    }
    url.username="";
    url.password="";
    url.hash="";
    for(const key of ["__clerk_synced","__clerk_status","session_id"]){
      url.searchParams.delete(key);
    }
    return url.href;
  };

  const accountPortalUrl=(page="/sign-in",href=location.href)=>{
    const portalPage=["/user","/sign-up"].includes(page)?page:"/sign-in";
    const redirectUrl=encodeURIComponent(safeReturnUrl(href));
    return `${NBL_ACCOUNT_PORTAL}${portalPage}?redirect_url=${redirectUrl}`;
  };

  window.NBLAuthFlow=Object.freeze({safeReturnUrl,accountPortalUrl});

  const loadExternalScript=(src,attributes={})=>new Promise((resolve,reject)=>{
    const existing=[...document.scripts].find(script=>script.src===src);
    if(existing){
      if(existing.dataset.nblLoaded==="true") return resolve();
      if(existing.dataset.nblFailed==="true") return reject(new Error("Authentication service failed to load."));
      existing.addEventListener("load",()=>resolve(),{once:true});
      existing.addEventListener("error",()=>reject(new Error("Authentication service failed to load.")),{once:true});
      return;
    }
    const script=document.createElement("script");
    script.src=src;
    script.async=true;
    Object.entries(attributes).forEach(([key,value])=>script.setAttribute(key,value));
    script.addEventListener("load",()=>{
      script.dataset.nblLoaded="true";
      resolve();
    },{once:true});
    script.addEventListener("error",()=>{
      script.dataset.nblFailed="true";
      reject(new Error("Authentication service failed to load."));
    },{once:true});
    document.head.appendChild(script);
  });

  const decodeClerkDomain=publishableKey=>{
    const encoded=(publishableKey.split("_")[2]||"").replace(/-/g,"+").replace(/_/g,"/");
    const padded=encoded.padEnd(Math.ceil(encoded.length/4)*4,"=");
    return atob(padded).replace(/\$/,"");
  };

  const getNblClerk=()=>{
    if(nblClerk) return Promise.resolve(nblClerk);
    if(nblClerkPromise) return nblClerkPromise;
    nblClerkPromise=(async()=>{
      const publishableKey=NBL_CLERK_PUBLISHABLE_KEY;
      if(!publishableKey.startsWith("pk_live_")) throw new Error("NBL account connection is not configured for production.");
      const clerkDomain=decodeClerkDomain(publishableKey);
      if(!clerkDomain) throw new Error("NBL account connection is unavailable.");

      // Account pages and other NBL tools may have loaded the SAME Clerk singleton
      // already. Waiting for a second "load" event on an already loaded <script>
      // leaves Beans perpetually signed out on that page.
      if(!window.Clerk){
        await loadExternalScript(
          `https://${clerkDomain}/npm/@clerk/clerk-js@6/dist/clerk.browser.js`,
          {crossorigin:"anonymous","data-clerk-publishable-key":publishableKey}
        );
      }

      if(!window.Clerk) throw new Error("NBL account connection failed to initialize.");
      await window.Clerk.load();
      nblClerk=window.Clerk;
      return nblClerk;
    })().catch(error=>{
      nblClerkPromise=null;
      throw error;
    });
    return nblClerkPromise;
  };


  const getNblBeansAuthToken=async()=>{
    try{
      const clerk=await getNblClerk();
      if(!clerk?.session) return null;
      // Same tolerant, single-Clerk session policy as the working account
      // checkout: a short token-cache hiccup is not a sign-out.
      for(let attempt=0;attempt<3;attempt++){
        try{
          const token=await clerk.session.getToken(attempt?{skipCache:true}:undefined);
          if(typeof token==="string"&&token.trim()) return token.trim();
        }catch{}
        if(attempt<2)await new Promise(resolve=>setTimeout(resolve,180));
      }
      return null;
    }catch{
      return null;
    }
  };

  // A late Clerk session restore or a briefly missing JWT is NOT proof that
  // the member signed out. Wait briefly and try a fresh token before offering
  // another sign-in redirect. No new payment or entitlement is issued here.
  const getNblBillingSessionToken=async()=>{
    let clerk;
    try{
      clerk=await getNblClerk();
    }catch{
      throw new Error("NBL sign-in could not connect. Stay here and retry when the account service is available.");
    }
    for(let attempt=0;attempt<4;attempt++){
      if(clerk?.session){
        try{
          const token=await clerk.session.getToken(attempt?{skipCache:true}:undefined);
          if(typeof token==="string"&&token.trim()) return token.trim();
        }catch{
          // Transient token failure: retry without bouncing a signed-in user.
        }
      }
      if(attempt<3) await new Promise(resolve=>setTimeout(resolve,200));
    }
    if(!clerk?.isSignedIn&&!clerk?.user&&!clerk?.session) return null;
    throw new Error("Your NBL account is signed in, but its secure session has not finished connecting. Please retry checkout here; if it continues, sign out and back in.");
  };

  const trustedNblBillingDestination=value=>{
    const url=new URL(String(value||""));
    if(url.protocol!=="https:"||!["buy.stripe.com","checkout.stripe.com","billing.stripe.com"].includes(url.hostname)){
      throw new Error("The secure billing destination could not be verified.");
    }
    return url.href;
  };
  const requestNblBilling=async({plan=null,portal=false}={})=>{
    const token=await getNblBillingSessionToken();
    if(!token) return {signInRequired:true,signInUrl:accountPortalUrl("/sign-in")};
    const route=portal?"/billing/portal":"/billing/checkout";
    const response=await fetch(`${NBL_CHAT_GATEWAY_API}${route}`,{
      method:"POST",
      headers:{Accept:"application/json","Content-Type":"application/json",Authorization:`Bearer ${token}`},
      body:JSON.stringify(portal?{}:{plan}),
      cache:"no-store"
    });
    const payload=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(payload?.message||"Secure billing is temporarily unavailable.");
    const destination=portal
      ?payload?.portalUrl
      :payload?.route==="manage_existing_subscription"
        ?payload?.portalUrl
        :payload?.checkoutUrl;
    return {
      signInRequired:false,
      payload,
      destination:trustedNblBillingDestination(destination)
    };
  };

  const requestNblMeter=async()=>{
    const token=await getNblBillingSessionToken();
    if(!token) return {signInRequired:true,signInUrl:accountPortalUrl("/sign-in"),meter:null};
    const response=await fetch(`${NBL_CHAT_GATEWAY_API}/chat/meter`,{
      method:"GET",
      headers:{Accept:"application/json",Authorization:`Bearer ${token}`},
      cache:"no-store"
    });
    const payload=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(payload?.message||"Membership status is temporarily unavailable.");
    return {signInRequired:false,meter:payload?.meter||null};
  };

  const exitFounderCustomerMode=async()=>{
    const token=await getNblBillingSessionToken();
    if(!token) return {signInRequired:true,signInUrl:accountPortalUrl("/sign-in"),meter:null};
    const response=await fetch(`${NBL_CHAT_GATEWAY_API}/chat/meter/exit-founder`,{
      method:"POST",
      headers:{Accept:"application/json",Authorization:`Bearer ${token}`},
      cache:"no-store"
    });
    const payload=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(payload?.message||"Founder customer mode could not be changed.");
    return {signInRequired:false,meter:payload?.meter||null};
  };

  window.NBLBillingBridge={
    checkout:plan=>requestNblBilling({plan}),
    portal:()=>requestNblBilling({portal:true}),
    meter:requestNblMeter,
    exitFounderCustomerMode
  };

  window.NBLAccountBridge={
    getClerk:getNblClerk,
    getToken:getNblBeansAuthToken,
    api:NBL_ACCOUNT_STORE_API
  };

  const getUniversityPanel=()=>{
    if(room.key!=="university") return null;
    let panel=document.querySelector(".nbl-connected-account");
    if(panel) return panel;
    const main=document.querySelector("main");
    if(!main) return null;
    panel=document.createElement("section");
    panel.className="nbl-connected-account";
    panel.setAttribute("aria-labelledby","nbl-connected-account-title");
    panel.innerHTML=`
      <div class="nbl-connected-account-inner">
        <p class="nbl-connected-account-kicker">Student account</p>
        <h2 id="nbl-connected-account-title">Use the same NBL account for enrollment and the campus.</h2>
        <p>Free public learning tours are available without signing in. General course enrollment and tuition are closed.</p>
        <div class="nbl-connected-account-actions">
          <button type="button" data-nbl-panel-signin>Sign in</button>
        </div>
        <p class="nbl-connected-account-status" data-nbl-panel-status>Sign in before enrollment checkout.</p>
        <small>LOCKE checks protected learning access server-side. Public tours do not authorize any payment or course enrollment.</small>
      </div>`;
    const hero=main.querySelector(".hero");
    if(hero) hero.insertAdjacentElement("afterend",panel);
    else main.prepend(panel);
    return panel;
  };

  const readUniversityAccess=async clerk=>{
    const panel=getUniversityPanel();
    if(!panel||!clerk?.isSignedIn||!clerk.session) return;
    const statusEl=panel.querySelector("[data-nbl-panel-status]");
    try{
      statusEl.textContent="Checking NBL Unreasonable Doubts access…";
      const token=await clerk.session.getToken();
      const response=await fetch(NBL_CHAT_PLUS_API,{
        method:"POST",
        headers:{Accept:"application/json","Content-Type":"application/json",Authorization:`Bearer ${token}`},
        body:JSON.stringify({action:"status"}),
        cache:"no-store"
      });
      const payload=await response.json().catch(()=>({}));
      if(response.status===401){
        statusEl.textContent="Your NBL session needs to be refreshed. Sign in again to check NBL Unreasonable Doubts access.";
        return;
      }
      if(!response.ok) throw new Error("NBL Unreasonable Doubts access could not be checked right now.");
      statusEl.textContent=payload?.university?.allowed===true
        ?"Account connected. NBL Unreasonable Doubts access is active for this account."
        :"Account connected. NBL Unreasonable Doubts enrollment is not active for this account.";
    }catch(error){
      statusEl.textContent=error?.message||"NBL Unreasonable Doubts access is temporarily unavailable.";
    }
  };

  const setupNblAccountUi=header=>{
    const accountButton=header.querySelector(".nbl-world-account");
    const userHost=header.querySelector(".nbl-world-user");
    if(!accountButton||!userHost) return;
    const panel=getUniversityPanel();
    const panelSignIn=panel?.querySelector("[data-nbl-panel-signin]");
    const panelStatus=panel?.querySelector("[data-nbl-panel-status]");
    let clerk=null;

    const addAuxButton=(label,handler)=>{
      const button=document.createElement("button");
      button.type="button";
      button.className="nbl-world-account nbl-world-account-secondary";
      button.textContent=label;
      button.addEventListener("click",handler);
      userHost.appendChild(button);
      userHost.hidden=false;
      return button;
    };

    const render=()=>{
      userHost.hidden=true;
      userHost.replaceChildren();
      accountButton.hidden=false;
      accountButton.disabled=false;

      if(!clerk){
        accountButton.textContent="Sign in";
        accountButton.title="Sign in to your NBL account";
        return;
      }

      if(clerk.isSignedIn){
        const user=clerk.user;
        const displayName=(user?.unsafeMetadata?.displayName||user?.publicMetadata?.displayName||user?.username||user?.fullName||user?.firstName||user?.primaryEmailAddress?.emailAddress||"Account").trim();
        accountButton.textContent=room.key==="home"?"My account":displayName;
        accountButton.title="Open your existing NBL account";
        void (async()=>{
          try{
            const token=await getNblBeansAuthToken();
            if(!token) return;
            const response=await fetch(`${NBL_ACCOUNT_STORE_API}?action=summary`,{
              headers:{Accept:"application/json",Authorization:`Bearer ${token}`},
              cache:"no-store"
            });
            const payload=await response.json().catch(()=>({}));
            const username=String(payload?.profile?.username||"").trim();
            if(response.ok&&username&&room.key!=="home"&&clerk?.isSignedIn) accountButton.textContent=username;
          }catch{}
        })();
        // One Clerk session across NBL. Sign out here, without deleting a profile.
        const signOutButton=addAuxButton("Sign out",async()=>{
          if(!clerk?.isSignedIn)return;
          signOutButton.disabled=true;
          signOutButton.textContent="Signing out…";
          try{
            resetBeansVoice();
        await clerk.signOut();
            render();
            if(room.key!=="home")location.assign("/");
          }catch{
            signOutButton.disabled=false;
            signOutButton.textContent="Retry sign out";
          }
        });
        signOutButton.setAttribute("aria-label","Sign out of New Beansland");
        if(panelSignIn) panelSignIn.hidden=true;
        void readUniversityAccess(clerk);
      }else{
        accountButton.textContent="Sign in";
        accountButton.title="Sign in to your NBL account";
        if(panelSignIn){
          panelSignIn.hidden=false;
          panelSignIn.disabled=false;
          panelSignIn.textContent="Sign in";
        }
        if(panelStatus) panelStatus.textContent="Sign in before enrollment checkout.";
      }
    };

    const openSignIn=()=>{
      location.href=accountPortalUrl("/sign-in");
    };

    const openAccount=()=>{
      if(clerk?.isSignedIn){
        location.href="/account.html";
        return;
      }
      openSignIn();
    };

    accountButton.addEventListener("click",openAccount);
    panelSignIn?.addEventListener("click",openSignIn);

    render();
    accountButton.disabled=true;
    accountButton.textContent="Connecting…";
    void getNblClerk().then(loaded=>{
      clerk=loaded;
      clerk.addListener?.(render);
      render();
    }).catch(()=>{
      accountButton.disabled=false;
      accountButton.textContent="Sign in";
      if(panelStatus) panelStatus.textContent="Account connection is temporarily unavailable here. You can still use the NBL account portal.";
    });
  };

  document.body.dataset.nblRoom=room.key||"other";

  if(!document.querySelector('link[rel="manifest"]')){
    const manifest=document.createElement("link");
    manifest.rel="manifest";
    manifest.href="/site.webmanifest";
    document.head.appendChild(manifest);
  }
  if(!document.querySelector('link[rel~="icon"]')){
    const favicon=document.createElement("link");
    favicon.rel="icon";
    favicon.type="image/png";
    favicon.href="/assets/brand/nbl-official-mark.png?v=9e7ecbb9";
    document.head.appendChild(favicon);
  }
  if(!document.querySelector('link[rel="apple-touch-icon"]')){
    const touch=document.createElement("link");
    touch.rel="apple-touch-icon";
    touch.href="/assets/brand/nbl-official-mark.png?v=9e7ecbb9";
    document.head.appendChild(touch);
  }
  if(!document.getElementById("nbl-world-jsonld")){
    const jsonld=document.createElement("script");
    jsonld.id="nbl-world-jsonld";
    jsonld.type="application/ld+json";
    jsonld.textContent=JSON.stringify({
      "@context":"https://schema.org",
      "@graph":[
        {
          "@type":"Organization",
          "@id":"https://newbeansland.org/#organization",
          "name":"New Beansland",
          "alternateName":["NBL","New Beansland™","NBL™"],
          "url":"https://newbeansland.org/",
          "logo":"https://newbeansland.org/assets/brand/nbl-official-mark.png?v=9e7ecbb9",
          "email":"founder@newbeansland.org",
          "founder":{"@type":"Person","name":"Jamel Hawkins","url":"https://newbeansland.org/jamel-hawkins.html"}
        },
        {
          "@type":"WebSite",
          "@id":"https://newbeansland.org/#website",
          "url":"https://newbeansland.org/",
          "name":"New Beansland",
          "description":"Stories. Questions. Worlds.",
          "publisher":{"@id":"https://newbeansland.org/#organization"}
        }
      ]
    });
    document.head.appendChild(jsonld);
  }

  const header=document.createElement("header");
  header.className="nbl-world-header";
  header.innerHTML=room.key==="home"?`
    <div class="nbl-world-header-inner nbl-world-header-home">
      <a class="nbl-world-brand" href="/" aria-label="New Beansland home">
        <img src="/assets/brand/nbl-official-mark.png?v=9e7ecbb9" alt="New Beansland official mark" width="52" height="52">
        <span class="nbl-world-brand-copy">
          <strong>New Beansland™</strong>
          <small>${room.label}</small>
        </span>
      </a>
      <div class="nbl-world-home-actions">
        <button class="nbl-world-beans-toggle nbl-world-chat-launch" type="button" aria-expanded="false" aria-controls="nbl-beans-panel" aria-label="Open Beans">
          <img src="/Beans_Hi_Basic.png" alt="" aria-hidden="true">
          <span>Beans</span>
        </button>
        <button class="nbl-world-account nbl-world-account-primary" type="button">Sign in</button>
        <div class="nbl-world-user" hidden aria-label="NBL account"></div>
      </div>
    </div>`:`
    <div class="nbl-world-header-inner">
      <a class="nbl-world-brand" href="/" aria-label="New Beansland home">
        <img src="/assets/brand/nbl-official-mark.png?v=9e7ecbb9" alt="New Beansland official mark" width="52" height="52">
        <span class="nbl-world-brand-copy">
          <strong>New Beansland™</strong>
          <small>${room.label}</small>
        </span>
      </a>
      <button class="nbl-world-beans-toggle" type="button" aria-expanded="false" aria-controls="nbl-beans-panel" aria-label="Open Beans">Beans</button>
      <button class="nbl-world-account nbl-world-account-primary" type="button">Sign in</button>
      <div class="nbl-world-user" hidden aria-label="NBL account"></div>
      <button class="nbl-world-menu" type="button" aria-expanded="false" aria-controls="nbl-world-nav" aria-label="Open New Beansland worlds">Worlds</button>
      <nav class="nbl-world-nav" id="nbl-world-nav" aria-label="New Beansland main navigation">
        ${nav.map(([key,label,href,external])=>`<a href="${href}"${key==="search"?' data-nbl-open-search':''}${room.key===key&&key?' aria-current="page"':''}${external?' target="_blank" rel="noopener noreferrer"':''}>${label}</a>`).join("")}
      </nav>
    </div>`;

  let searchTrigger=null;
  const beansToggle=header.querySelector(".nbl-world-beans-toggle");
  const searchPanel=document.createElement("section");
  searchPanel.className="nbl-search-panel";
  searchPanel.id="nbl-search-panel";
  searchPanel.hidden=true;
  searchPanel.setAttribute("aria-label","Search New Beansland");
  searchPanel.innerHTML=`
    <div class="nbl-search-card" role="dialog" aria-modal="true" aria-labelledby="nbl-search-title">
      <div class="nbl-search-head">
        <div>
          <p class="nbl-search-kicker">New Beansland · Public search</p>
          <h2 id="nbl-search-title">Search New Beansland</h2>
          <p class="nbl-search-note">Searches New Beansland only.</p>
        </div>
        <button class="nbl-search-close" type="button" data-nbl-search-close aria-label="Close NBL Search">✕</button>
      </div>
      <form class="nbl-search-form" data-nbl-search-form>
        <label for="nbl-search-input">What are you looking for?</label>
        <div class="nbl-search-row">
          <input id="nbl-search-input" name="q" type="search" inputmode="search" autocomplete="off" maxlength="220" placeholder="Search New Beansland…" required>
          <button type="submit">Search</button>
        </div>
      </form>
      <p class="nbl-search-status" data-nbl-search-status role="status" aria-live="polite">Search the NBL system. Results replace each other — this is not a chat.</p>
      <div class="nbl-search-results" data-nbl-search-results></div>
      <a class="nbl-search-google" data-nbl-search-google href="https://www.google.com/" target="_blank" rel="noopener noreferrer" hidden>Not here? Check Google ↗</a>
      <p class="nbl-search-meta" data-nbl-search-meta>New Beansland public search</p>
    </div>`;

  const beansPanel=document.createElement("section");
  beansPanel.className="nbl-beans-panel";
  beansPanel.id="nbl-beans-panel";
  beansPanel.hidden=true;
  beansPanel.setAttribute("aria-label","Beans AI assistant");
  beansPanel.innerHTML=`
    <div class="nbl-beans-card" role="dialog" aria-modal="true" aria-labelledby="nbl-beans-title">
      <div class="nbl-beans-head">
        <button class="nbl-chat-drawer-toggle" type="button" data-nbl-chat-drawer-toggle aria-expanded="false" aria-controls="nbl-chat-drawer" aria-label="Open Beans menu">
          <img src="/assets/brand/nbl-official-mark.png?v=9e7ecbb9" alt="" aria-hidden="true">
        </button>
        <div class="nbl-beans-title-wrap">
          <img src="/Beans_Hi_Basic.png" alt="Beans" class="nbl-beans-avatar">
          <div>
            <p class="nbl-beans-kicker">New Beansland</p>
            <h2 id="nbl-beans-title">Beans</h2>
          </div>
        </div>
        <button class="nbl-beans-close" type="button" data-nbl-beans-close aria-label="Close Beans">✕</button>
      </div>

      <div class="nbl-chat-drawer-shade" data-nbl-chat-drawer-shade hidden></div>
      <aside class="nbl-chat-drawer" id="nbl-chat-drawer" data-nbl-chat-drawer aria-label="Beans menu" tabindex="-1" hidden>
        <div class="nbl-chat-drawer-head">
          <div>
            <p>New Beansland™</p>
            <strong>Beans</strong>
            <small>Your NBL personal AI assistant, tools, and saved chats.</small>
          </div>
          <button type="button" data-nbl-chat-drawer-close aria-label="Close Beans menu">✕</button>
        </div>
        <div class="nbl-chat-drawer-scroll">
          <button class="nbl-chat-drawer-item" type="button" data-nbl-drawer-new>
            <img src="/Beans_Hi_Basic.png" alt="" aria-hidden="true">
            <span><strong>New chat</strong><small>Start fresh with Beans</small></span>
          </button>
          <button class="nbl-chat-drawer-item" type="button" data-nbl-drawer-mirror hidden>
            <span class="nbl-chat-drawer-fallback" aria-hidden="true">◐</span>
            <span><strong>Look in the Mirror</strong><small>Private Founder check · not saved</small></span>
          </button>

          <section class="nbl-chat-drawer-history" aria-labelledby="nbl-chat-drawer-history-title">
            <div class="nbl-chat-drawer-section-head">
              <strong id="nbl-chat-drawer-history-title">Recent conversations</strong>
              <a href="/account.html">Manage all</a>
            </div>
            <p data-nbl-drawer-history-status>Sign in to see saved conversations.</p>
            <div data-nbl-drawer-history-list></div>
          </section>

          <button class="nbl-chat-drawer-item" type="button" data-nbl-drawer-grey hidden>
            <img src="/assets/site/homepage/nbl-grey-hall-world-card.png?v=60521f7e" alt="" aria-hidden="true">
            <span><strong>Professor Grey™</strong><small>Virgo System™ faculty layer · NBL Unreasonable Doubts entitlement required</small></span>
          </button>

          <button class="nbl-chat-drawer-item" type="button" data-nbl-drawer-plans aria-expanded="false">
            <img src="/assets/brand/nbl-official-mark.png?v=9e7ecbb9" alt="" aria-hidden="true">
            <span><strong>Beans membership &amp; usage</strong><small>Seven-day free trial · Basic · Plus · Deluxe · Get More</small></span>
          </button>
          <div class="nbl-chat-drawer-plans" data-nbl-drawer-plan-card hidden>
<details class="nbl-drawer-category"><summary><strong>Beans &amp; add-ons</strong><small>Free trial · Basic · Plus · Deluxe · replies</small></summary><div class="nbl-drawer-category-content">
<article><strong>${NBL_PRODUCT_PLANS.free.name} · ${NBL_PRODUCT_PLANS.free.price}</strong><span>Seven days or 20 successful replies, whichever comes first. No card is required.</span><a class="nbl-billing-action" href="/customer-bank.html#membership-card">View in the Account Center</a></article>
<article><strong>${NBL_PRODUCT_PLANS.allInOne.name} · ${NBL_PRODUCT_PLANS.allInOne.price}</strong><span>Beans and eligible NBL services.</span><a class="nbl-billing-action" href="/customer-bank.html#membership-card">Choose in the Account Center</a></article>
<article><strong>${NBL_PRODUCT_PLANS.nblPlus.name} · ${NBL_PRODUCT_PLANS.nblPlus.price}</strong><span>Higher included NBL service allowances; Learning separate.</span><a class="nbl-billing-action" href="/customer-bank.html#membership-card">Choose in the Account Center</a></article>
<article><strong>${NBL_PRODUCT_PLANS.foundersDeluxe.name} · ${NBL_PRODUCT_PLANS.foundersDeluxe.price}</strong><span>Highest NBL membership tier.</span><a class="nbl-billing-action" href="/customer-bank.html#membership-card">Choose in the Account Center</a></article>
<article><strong>${NBL_PRODUCT_PLANS.getMore.name} · ${NBL_PRODUCT_PLANS.getMore.price}</strong><span>${NBL_PRODUCT_PLANS.getMore.replies}. ${NBL_PRODUCT_PLANS.getMore.expiry}</span><a class="nbl-billing-action" href="/customer-bank.html#membership-card">Choose in the Account Center</a></article>
<article><strong>${NBL_PRODUCT_PLANS.nblUsage.name} · ${NBL_PRODUCT_PLANS.nblUsage.price}</strong><span>Manual refills start at $10. Checkout held until wallet and payment verification.</span><a href="/customer-bank.html#vault-view">Preview NBL usage</a></article></div></details>
<details class="nbl-drawer-category" hidden style="display:none!important"><summary><strong>Learning & teachers</strong><small>Campus packages · Professor Grey · continuation</small></summary><div class="nbl-drawer-category-content"><article><strong>${NBL_PRODUCT_PLANS.beansUniversity.name} · ${NBL_PRODUCT_PLANS.beansUniversity.price}</strong><span>Combined Beans + Learning membership. Renews at $14.99/month until cancelled or changed.</span><button class="nbl-billing-action" type="button" data-nbl-billing-plan="beans_university" disabled aria-disabled="true" title="Learning checkout verification pending">Learning membership checkout pending</button></article>
<article><strong>${NBL_PRODUCT_PLANS.foundationStudentContinuation.name} · ${NBL_PRODUCT_PLANS.foundationStudentContinuation.price}</strong><span>Only for verified $34.99 purchasers, beginning after their included first month. Renews at $9.99/month until cancelled or changed.</span><button class="nbl-billing-action" type="button" data-nbl-billing-plan="foundation_student_continuation" disabled aria-disabled="true" title="Eligibility and checkout pending">Student continuation checkout pending</button></article>
<article><strong>${NBL_PRODUCT_PLANS.foundationUniversity.name} · ${NBL_PRODUCT_PLANS.foundationUniversity.price}</strong><span>Foundation materials and the first month of Beans + Learning. Qualifying continuation: $9.99/month. Enrollment held.</span><button class="nbl-billing-action" type="button" data-nbl-billing-plan="foundation_university" disabled aria-disabled="true" title="Learning checkout verification pending">Foundation + Learning pending</button></article>
<article><strong>${NBL_PRODUCT_PLANS.guidedFoundation.name} · ${NBL_PRODUCT_PLANS.guidedFoundation.price}</strong><span>Foundation physical + digital materials plus one month of the full Learning guided experience with Professor Grey™ / Virgo System™.</span><button class="nbl-billing-action" type="button" data-nbl-billing-plan="full_foundation" disabled aria-disabled="true" title="Learning checkout verification pending">Guided Foundation checkout pending</button></article>
<article><strong>${NBL_PRODUCT_PLANS.fullNbluDiy?.name||"Full NBLU Experience — Digital DIY"} · ${NBL_PRODUCT_PLANS.fullNbluDiy?.price||"$184.99 one-time"}</strong><span>Same planned Full NBLU digital academic program as the physical-books option, without printed books. Six-month guided access begins only after Learning opening and LOCKE verification.</span><button class="nbl-billing-action" type="button" data-nbl-billing-plan="full_nblu_diy" disabled aria-disabled="true" title="Learning checkout verification pending">Digital DIY checkout pending</button></article>
<article><strong>${NBL_PRODUCT_PLANS.fullNblu.name} · ${NBL_PRODUCT_PLANS.fullNblu.price}</strong><span>Six months of the full Learning experience plus the staged physical-book and ebook entitlement across the planned program as material is completed and released. Shipping may be charged separately for physical stage packs.</span><button class="nbl-billing-action" type="button" data-nbl-billing-plan="full_nblu" disabled aria-disabled="true" title="Learning checkout verification pending">Full NBLU checkout pending</button></article>
<article><strong>${NBL_PRODUCT_PLANS.nbluContinuation.name} · ${NBL_PRODUCT_PLANS.nbluContinuation.price}</strong><span>Owner-only continuation after the included six-month Full NBLU guided period.</span><button class="nbl-billing-action" type="button" data-nbl-billing-plan="nblu_continuation" disabled aria-disabled="true" title="Learning checkout verification pending">Full NBLU continuation checkout pending</button></article></div></details>
<details class="nbl-drawer-category" hidden style="display:none!important"><summary><strong>NBL Services</strong><small>Books, Studios and separate creator credits</small></summary><div class="nbl-drawer-category-content"><article><strong>${NBL_PRODUCT_PLANS.studiosCredits?.name||"NBL Studios Credits"} · ${NBL_PRODUCT_PLANS.studiosCredits?.price||"$8.99 one-time"}</strong><span>500 NBL Studios Credits for separately quoted creative generations. New credit checkout held; see the quote before creating.</span><a href="/studio/creator.html">View creator pricing</a></article>
<article><strong>${NBL_PRODUCT_PLANS.foundationProgram.name} · ${NBL_PRODUCT_PLANS.foundationProgram.price}</strong><span>Two physical books and one month of Beans; no ebooks or Learning materials included. The Learning is under construction; school payments are closed. No Learning enrollment.</span><button class="nbl-billing-action" type="button" data-nbl-billing-plan="foundation" disabled aria-disabled="true" title="Fulfillment and recurring-billing verification pending">Foundation checkout pending</button></article></div></details>
<a class="nbl-billing-manage" href="/customer-bank.html#membership-card">Manage billing in the Account Center</a>
            <p class="nbl-billing-status" data-nbl-billing-status role="status">Foundation and Learning checkouts are held pending verified renewal consent, fulfillment, payment and LOCKE identity binding.</p>
          </div>

          <a class="nbl-chat-drawer-item" href="/privacy.html">
            <span class="nbl-chat-drawer-fallback" aria-hidden="true">i</span>
            <span><strong>Privacy & AI notice</strong><small>Read NBL data-use and AI limitations at any time</small></span>
          </a>
          <a class="nbl-chat-drawer-item" href="/account.html">
            <span class="nbl-chat-drawer-fallback" aria-hidden="true">NBL</span>
            <span><strong>Account</strong><small>Username, security, usage, and saved history</small></span>
          </a>

          <a class="nbl-chat-drawer-item" href="/">
            <img src="/assets/brand/nbl-official-mark.png?v=9e7ecbb9" alt="" aria-hidden="true">
            <span><strong>New Beansland</strong><small>Return to the public world</small></span>
          </a>
        </div>
        <div class="nbl-chat-drawer-foot">
          <button class="nbl-chat-drawer-account" type="button" data-nbl-drawer-account-action>Sign in</button>
        </div>
      </aside>

      <div class="nbl-quick-selector" id="nbl-quick-selector" data-nbl-quick-selector role="group" aria-label="Retired conversation switcher" hidden inert style="display:none!important">
        <button type="button" data-nbl-quick="beans" aria-label="Chat with Beans"><img src="/Beans_Hi_Basic.png" alt="" aria-hidden="true"><strong>Beans</strong><small>AI assistant</small></button>
        <button type="button" data-nbl-quick="grey" aria-label="Talk to Professor Grey, LOCKE authorization required"><img src="/Professor_Grey.png" alt="" aria-hidden="true"><strong>Grey</strong><small>Teaching · LOCKE</small></button>
        <a href="/university.html" data-nbl-quick="university" aria-label="NBL Unreasonable Doubts entrance, enrollment and LOCKE approval required"><img src="/assets/site/homepage/nbl-grey-hall-world-card.png?v=60521f7e" alt="" aria-hidden="true"><strong>Learning</strong><small>Locked · enrollment</small></a>
      </div>
      <div class="nbl-chat-modes" role="tablist" aria-label="Beans mode" hidden style="display:none!important">
        <button id="nbl-chat-tab-beans" type="button" class="is-active" data-nbl-chat-mode="beans" role="tab" aria-controls="nbl-chat-panel-beans" aria-selected="true" tabindex="0">Beans</button>
        <button id="nbl-chat-tab-plus" type="button" data-nbl-chat-mode="plus" role="tab" aria-controls="nbl-chat-panel-plus" aria-selected="false" aria-label="NBL Unreasonable Doubts Professor Grey™ / Virgo System™" tabindex="-1" hidden>Learning</button>
      </div>

      <section id="nbl-chat-panel-beans" role="tabpanel" aria-labelledby="nbl-chat-tab-beans" tabindex="0" data-nbl-beans-regular>
        <!-- Beans is an independent, persistent character display. Swap the image for seasonal merch without changing chat or message history. -->
        <div class="nbl-beans-presence" data-nbl-beans-presence>
          <img class="nbl-beans-presence-art" src="/Beans_Hi_Basic.png" alt="Beans wearing his current New Beansland outfit" loading="eager" decoding="async">
        </div>
        <div class="nbl-beans-log" data-nbl-beans-log aria-live="polite">
          <div class="nbl-beans-message is-beans"><strong>Beans</strong><p>I'm Beans. What's up?</p></div>
        </div>
          <section class="nbl-still-tools" data-nbl-still-tools hidden tabindex="-1" role="region" aria-label="Still visual tools within Beans">
            <div class="nbl-still-tools-head"><strong>Canva designs</strong><button type="button" data-nbl-still-close aria-label="Close Canva designs">×</button></div>
            <p class="nbl-still-note">Your Canva designs, in this Beans chat.</p>
            <p class="nbl-still-status" data-nbl-still-status role="status" aria-live="polite">Loading Canva connection…</p>
            <div class="nbl-still-controls" data-nbl-still-controls></div>
            <div class="nbl-still-designs" data-nbl-still-designs hidden></div>
          </section>
        <form class="nbl-beans-form" data-nbl-beans-form>
          <div data-nbl-speech-controls style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <button type="button" class="nbl-beans-stop" data-nbl-speech-stop hidden aria-label="Stop talking">Stop talking</button>
            <button type="button" class="nbl-beans-stop" data-nbl-speech-mute aria-pressed="false" hidden>Mute auto speech</button>
          </div>
          <fieldset data-nbl-voice-settings hidden style="margin:6px 0;padding:8px;border:1px solid #796438;border-radius:8px">
            <legend>Voice settings</legend><label>Speaking voice <select data-nbl-voice-choice><option value="official">Beans (official)</option><option value="device">Device voice (optional)</option></select></label>
            <p>Beans is the default voice.</p><button type="button" data-nbl-voice-settings-close>Done</button>
          </fieldset>
          <label class="nbl-beans-sr-only" for="nbl-beans-input">Message Beans</label>
          <div class="nbl-beans-tool-state" data-nbl-tool-state hidden>
            <span data-nbl-tool-mode-label>Auto</span>
            <button type="button" data-nbl-tool-reset aria-label="Clear selected Beans tool">×</button>
          </div>
          <div class="nbl-beans-attachments" data-nbl-beans-attachments hidden></div>
          <div class="nbl-beans-knowledge" data-nbl-beans-knowledge hidden></div>
          <div class="nbl-beans-composer">
            <div class="nbl-beans-tools-wrap">
              <button class="nbl-beans-tool-toggle" type="button" data-nbl-tools-toggle aria-expanded="false" aria-controls="nbl-beans-tools-menu" aria-label="Open Beans tools">+</button>
              <div class="nbl-beans-tools-menu" id="nbl-beans-tools-menu" data-nbl-tools-menu role="group" aria-label="Add to your message" hidden>
                <p class="nbl-beans-tools-head">Add</p>
                <button type="button" data-nbl-tool="still-camera"><strong>Camera</strong></button>
                <button type="button" data-nbl-tool="attach"><strong>Photos &amp; files</strong></button>
                <button type="button" data-nbl-tool="knowledge-upload"><strong>Save a file for Beans</strong></button>
                <button type="button" data-nbl-tool="knowledge"><strong>Ask about saved files</strong></button>
                <p class="nbl-beans-tools-head">Create &amp; search</p>
                <button type="button" data-nbl-tool="image"><strong>Create an image</strong></button>
                <button type="button" data-nbl-tool="artifact"><strong>Create a file</strong></button>
                <button type="button" data-nbl-tool="web"><strong>Search the web</strong></button>
                <button type="button" data-nbl-tool="code"><strong>Code &amp; data</strong></button>
                <p class="nbl-beans-tools-head">Connected</p>
                <button type="button" data-nbl-tool="still-canva"><strong>Canva designs</strong></button>
                <button type="button" data-nbl-tool="navigation"><strong>Directions</strong></button>
                <button type="button" data-nbl-tool="pdf-local"><strong>PDF reader</strong></button>
                <p class="nbl-beans-tools-head">Voice</p>
                <button type="button" data-nbl-tool="voice-mode"><strong>Voice mode</strong></button>
                <button type="button" data-nbl-tool="voice-settings"><strong>Voice settings</strong></button>
                <p class="nbl-beans-tools-note">Some tools need an eligible membership. Beans checks before anything is charged.</p>
              </div>
              <input data-nbl-beans-file type="file" accept="image/png,image/jpeg,image/webp,image/gif,application/pdf,text/plain,text/markdown,text/csv,application/json" multiple hidden>
              <input data-nbl-still-camera type="file" accept="image/*" capture="environment" hidden>
              <input data-nbl-beans-knowledge-file type="file" accept=".pdf,.txt,.md,.json,.html,.css,.js,.ts,.py,.doc,.docx,.pptx,.c,.cpp,.cs,.go,.java,.php,.rb,.sh,.tex,application/pdf,application/json,text/plain,text/markdown,text/html" hidden>
            </div>
            <button class="nbl-quick-toggle" type="button" data-nbl-quick-toggle aria-controls="nbl-quick-selector" aria-expanded="false" aria-label="Retired conversation switcher" hidden inert style="display:none!important" tabindex="-1">⌕</button>
            <textarea id="nbl-beans-input" name="message" rows="2" maxlength="4000" placeholder="Ask Beans anything…" required></textarea>
            <div class="nbl-beans-intelligence-wrap">
              <button class="nbl-beans-intelligence-toggle" type="button" data-nbl-intelligence-toggle aria-label="Beans intelligence settings: Instant" aria-haspopup="true" aria-expanded="false" aria-controls="nbl-beans-intelligence-menu" title="Beans intelligence: Instant"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 4a4 4 0 0 0-7 2.6A4 4 0 0 0 4 14a4 4 0 0 0 4 5h1V5.2M12 4a4 4 0 0 1 7 2.6A4 4 0 0 1 20 14a4 4 0 0 1-4 5h-1V5.2M9 8c-2 0-3 1-3 3m12 0c0-2-1-3-3-3M9 15c-1 0-2 1-2 2m8-2c1 0 2 1 2 2"/></svg></button>
              <div id="nbl-beans-intelligence-menu" class="nbl-beans-intelligence-menu" data-nbl-intelligence-menu hidden role="group" aria-label="Beans intelligence preference">
                <button type="button" data-nbl-intelligence-level="instant" aria-pressed="true">Instant</button>
                <button type="button" data-nbl-intelligence-level="medium" aria-pressed="false">Medium</button>
                <button type="button" data-nbl-intelligence-level="high" aria-pressed="false">High</button>
              </div>
            </div>
            <button class="nbl-beans-mic" type="button" data-nbl-beans-mic aria-label="Dictate a message to Beans" title="Speak to Beans"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="9" y="2.5" width="6" height="12" rx="3"/><path d="M5.5 11v1a6.5 6.5 0 0 0 13 0v-1M12 18.5V22m-4 0h8"/></svg></button>
            <button class="nbl-beans-stop" type="button" data-nbl-beans-stop aria-label="Stop Beans response" hidden>Stop</button>
            <button class="nbl-beans-send" type="submit">Send</button>
          </div>
        </form>
        <p class="nbl-beans-note" data-nbl-beans-disclaimer style="margin-top:10px">
          Beans can make mistakes — check important information. Signed-in chats may be saved to your account. <a href="/privacy.html" style="color:inherit;text-decoration:underline">Privacy</a>
        </p>
        <p class="nbl-beans-status" data-nbl-beans-status role="status">Free Beans: 20 replies in your first seven days. No card required.</p>
        <p class="nbl-beans-note" data-nbl-beans-auth-note hidden>Free Beans requires a free NBL account. Want to talk to Beans? <a href="https://accounts.newbeansland.org/sign-in" data-nbl-beans-signin>Sign in</a> or <a href="https://accounts.newbeansland.org/sign-up" data-nbl-beans-signup>create a free account</a>. Public NBL pages stay open.</p>
      </section>

      <section id="nbl-chat-panel-plus" class="nbl-plus-shell" role="tabpanel" aria-labelledby="nbl-chat-tab-plus" tabindex="0" data-nbl-plus hidden>
        <div class="nbl-plus-access" data-nbl-plus-access tabindex="-1">
          <p class="nbl-beans-kicker">NBL Unreasonable Doubts</p>
          <h3>Professor Grey™ · Virgo System™ · powered by OpenAI</h3>
          <p data-nbl-plus-access-copy>Turn on Guided Learning after LOCKE confirms your course enrollment and Professor Grey™ access.</p>
          <button type="button" data-nbl-plus-signin>Sign in to check access</button>
        </div>

        <div data-nbl-plus-live hidden>
          <div class="nbl-plus-course">
            <label for="nbl-plus-course">Current course</label>
            <select id="nbl-plus-course" data-nbl-plus-course>
              <option value="APSK 101">APSK 101 · Skeptical Inquiry</option>
              <option value="ANSY 110">ANSY 110 · Analogical Reasoning</option>
              <option value="EBPR 120">EBPR 120 · Evidence-Based Practice</option>
            </select>
          </div>
          <div class="nbl-beans-log nbl-plus-log" data-nbl-plus-log aria-live="polite">
            <div class="nbl-beans-message is-beans"><strong>Professor Grey™</strong><p>Choose your course and ask me about the lesson.</p></div>
          </div>
          <form class="nbl-beans-form" data-nbl-plus-form>
            <label for="nbl-grey-teaching-tool">Professor Grey's teaching tools</label>
            <select id="nbl-grey-teaching-tool" data-nbl-grey-teaching-tool aria-label="Choose Professor Grey teaching tool">
              <option value="">Guided Learning · Grey chooses</option>
              <option value="explain">Explain the lesson</option>
              <option value="socratic">Socratic coaching</option>
              <option value="worked_example">Worked example</option>
              <option value="misconception">Misconception repair</option>
              <option value="practice">Ungraded practice</option>
              <option value="exit_ticket">Exit ticket</option>
              <option value="review_plan">Study and review plan</option>
              <option value="source_walkthrough">Course source walkthrough</option>
            </select>
            <label for="nbl-plus-input">Ask Professor Grey™</label>
            <div class="nbl-beans-row">
              <textarea id="nbl-plus-input" name="message" rows="2" maxlength="3500" placeholder="Ask about your course…" required></textarea>
              <button type="submit">Send</button>
            </div>
          </form>
          <form class="nbl-beans-form nbl-university-pdf-form" data-nbl-university-pdf-form>
            <label for="nbl-university-pdf-file">Submit coursework PDF to TEST</label>
            <div class="nbl-beans-row">
              <select data-nbl-university-pdf-type aria-label="PDF submission type">
                <option value="workbook">Workbook</option>
                <option value="practice">Practice</option>
                <option value="reflection">Reflection</option>
                <option value="project">Project</option>
              </select>
              <input id="nbl-university-pdf-file" data-nbl-university-pdf-file type="file" accept="application/pdf,.pdf">
              <button type="submit">Submit PDF</button>
            </div>
          </form>
          <p class="nbl-beans-status" data-nbl-university-pdf-status role="status">TEST reads the PDF for intake and adds the student work to the Registrar record.</p>
          <p class="nbl-beans-note" style="margin-top:10px">Professor Grey™ is the teaching persona inside the Virgo System™, powered by OpenAI. Course teaching and practice remain available only when LOCKE confirms eligible NBL Unreasonable Doubts access; test answers, rubrics, grading keys, and future assessment material stay sealed.</p>
          <p class="nbl-beans-status" data-nbl-plus-status role="status">Professor Grey™ is ready for the selected course.</p>
        </div>
      </section>
    </div>`;

  const beansClose=beansPanel.querySelector("[data-nbl-beans-close]");
  const chatDrawer=beansPanel.querySelector("[data-nbl-chat-drawer]");
  const chatDrawerShade=beansPanel.querySelector("[data-nbl-chat-drawer-shade]");
  const chatDrawerToggle=beansPanel.querySelector("[data-nbl-chat-drawer-toggle]");
  const chatDrawerClose=beansPanel.querySelector("[data-nbl-chat-drawer-close]");
  const chatDrawerNew=beansPanel.querySelector("[data-nbl-drawer-new]");
  const chatDrawerMirror=beansPanel.querySelector("[data-nbl-drawer-mirror]");
  const chatDrawerGrey=beansPanel.querySelector("[data-nbl-drawer-grey]");
  const chatDrawerPlans=beansPanel.querySelector("[data-nbl-drawer-plans]");
  const chatDrawerPlanCard=beansPanel.querySelector("[data-nbl-drawer-plan-card]");
  const billingButtons=[...beansPanel.querySelectorAll("[data-nbl-billing-plan]")];
  const billingPortal=beansPanel.querySelector("[data-nbl-billing-portal]");
  const billingStatus=beansPanel.querySelector("[data-nbl-billing-status]");
  const chatDrawerHistoryStatus=beansPanel.querySelector("[data-nbl-drawer-history-status]");
  const chatDrawerHistoryList=beansPanel.querySelector("[data-nbl-drawer-history-list]");
  const chatDrawerAccountAction=beansPanel.querySelector("[data-nbl-drawer-account-action]");
  const beansForm=beansPanel.querySelector("[data-nbl-beans-form]");
  const beansInput=beansPanel.querySelector("#nbl-beans-input");
  const beansSubmit=beansForm.querySelector('button[type="submit"]');
  const beansToolsToggle=beansPanel.querySelector("[data-nbl-tools-toggle]");
  const beansToolsMenu=beansPanel.querySelector("[data-nbl-tools-menu]");
  const beansFileInput=beansPanel.querySelector("[data-nbl-beans-file]");
  const stillCameraInput=beansPanel.querySelector("[data-nbl-still-camera]");
  const beansKnowledgeFileInput=beansPanel.querySelector("[data-nbl-beans-knowledge-file]");
  const beansAttachmentsEl=beansPanel.querySelector("[data-nbl-beans-attachments]");
  const beansKnowledgeEl=beansPanel.querySelector("[data-nbl-beans-knowledge]");
  const beansToolState=beansPanel.querySelector("[data-nbl-tool-state]");
  const beansToolModeLabel=beansPanel.querySelector("[data-nbl-tool-mode-label]");
  const beansToolReset=beansPanel.querySelector("[data-nbl-tool-reset]");
  const beansMic=beansPanel.querySelector("[data-nbl-beans-mic]");
  const intelligenceToggle=beansPanel.querySelector("[data-nbl-intelligence-toggle]");
  const intelligenceMenu=beansPanel.querySelector("[data-nbl-intelligence-menu]");
  let intelligenceMode="instant";
  const closeIntelligenceMenu=()=>{
    intelligenceMenu.hidden=true;
    intelligenceToggle.setAttribute("aria-expanded","false");
  };
  intelligenceToggle.addEventListener("click",()=>{
    const opening=intelligenceMenu.hidden;
    intelligenceMenu.hidden=!opening;
    intelligenceToggle.setAttribute("aria-expanded",opening?"true":"false");
  });
  intelligenceMenu.addEventListener("click",event=>{
    const button=event.target.closest("[data-nbl-intelligence-level]");
    if(!button)return;
    intelligenceMode=button.dataset.nblIntelligenceLevel;
    intelligenceMenu.querySelectorAll("[data-nbl-intelligence-level]").forEach(el=>{
      el.setAttribute("aria-pressed",String(el===button));
    });
    const title="Beans intelligence: "+intelligenceMode[0].toUpperCase()+intelligenceMode.slice(1);
    intelligenceToggle.setAttribute("aria-label",title);
    intelligenceToggle.title=title;
    closeIntelligenceMenu();
    beansStatus.textContent=intelligenceMode==="instant"
      ?"Instant selected."
      :intelligenceMode[0].toUpperCase()+intelligenceMode.slice(1)+" requested — your membership decides what is available.";
    beansInput.focus();
  });
  intelligenceMenu.addEventListener("keydown",event=>{
    if(event.key==="Escape"){closeIntelligenceMenu();intelligenceToggle.focus();}
  });
  document.addEventListener("pointerdown",event=>{
    if(!event.target.closest(".nbl-beans-intelligence-wrap"))closeIntelligenceMenu();
  });
  const beansStop=beansPanel.querySelector("[data-nbl-beans-stop]");
  const beansLog=beansPanel.querySelector("[data-nbl-beans-log]");
  const beansStatus=beansPanel.querySelector("[data-nbl-beans-status]");
  const beansAuthNote=beansPanel.querySelector("[data-nbl-beans-auth-note]");
  const beansSignInLink=beansPanel.querySelector("[data-nbl-beans-signin]");
  const beansSignUpLink=beansPanel.querySelector("[data-nbl-beans-signup]");
  beansSignInLink.href=accountPortalUrl("/sign-in");
  beansSignUpLink.href=accountPortalUrl("/sign-up");
  const stillTools=beansPanel.querySelector("[data-nbl-still-tools]");
  const stillStatus=beansPanel.querySelector("[data-nbl-still-status]");
  const stillControls=beansPanel.querySelector("[data-nbl-still-controls]");
  const stillDesigns=beansPanel.querySelector("[data-nbl-still-designs]");
  const stillClose=beansPanel.querySelector("[data-nbl-still-close]");
  let stillRequestVersion=0;
  const beansDisclaimer=beansPanel.querySelector("[data-nbl-beans-disclaimer]");
  let beansDisclaimerTimer=null;
  const brieflyShowBeansStatus=(text)=>{
    beansStatus.textContent=text;
    window.setTimeout(()=>{if(beansStatus.textContent===text) beansStatus.textContent="";},2000);
  };
  const regularBeansShell=beansPanel.querySelector("[data-nbl-beans-regular]");
  const plusShell=beansPanel.querySelector("[data-nbl-plus]");
  const modeButtons=[...beansPanel.querySelectorAll("[data-nbl-chat-mode]")];
  const nblQuickSelector=beansPanel.querySelector("[data-nbl-quick-selector]");
  const nblQuickToggle=beansPanel.querySelector("[data-nbl-quick-toggle]");
  let nblQuickTimer=null;
  const plusAccess=beansPanel.querySelector("[data-nbl-plus-access]");
  const plusAccessCopy=beansPanel.querySelector("[data-nbl-plus-access-copy]");
  const plusSignIn=beansPanel.querySelector("[data-nbl-plus-signin]");
  const plusLive=beansPanel.querySelector("[data-nbl-plus-live]");
  const plusCourse=beansPanel.querySelector("[data-nbl-plus-course]");
  const plusTeachingTool=beansPanel.querySelector("[data-nbl-grey-teaching-tool]");
  const plusLog=beansPanel.querySelector("[data-nbl-plus-log]");
  const plusForm=beansPanel.querySelector("[data-nbl-plus-form]");
  const plusInput=beansPanel.querySelector("#nbl-plus-input");
  const plusSubmit=plusForm.querySelector('button[type="submit"]');
  const plusStatus=beansPanel.querySelector("[data-nbl-plus-status]");
  const plusPdfForm=beansPanel.querySelector("[data-nbl-university-pdf-form]");
  const plusPdfType=beansPanel.querySelector("[data-nbl-university-pdf-type]");
  const plusPdfFile=beansPanel.querySelector("[data-nbl-university-pdf-file]");
  const plusPdfSubmit=plusPdfForm?.querySelector('button[type="submit"]');
  const plusPdfStatus=beansPanel.querySelector("[data-nbl-university-pdf-status]");
  const beansHistory=[{role:"assistant",content:"I'm Beans. What's up?"}];
  const plusHistory=[{role:"assistant",content:"Choose your course and ask me about the lesson."}];
  let beansConversationId=null;
  let beansHistoryLoadedFor=null;
  let beansHistoryLoadingFor=null;
  let beansHistoryRequestGeneration=0;
  let beansConversationGeneration=0;
  let beansAccountGeneration=0;
  let beansIdentityUserId=null;
  let activeChatMode="beans";
  let plusAccessCheckedFor=null;
  let plusAccessLoadingFor=null;
  let plusAccessRequestGeneration=0;
  let plusAllowed=false;
  let chatDrawerCloseTimer=null;
  let chatDrawerOpener=null;
  let chatHistoryEntry=null;
  let drawerHistoryRequestGeneration=0;
  let beansToolMode="auto";
  let beansAttachments=[];
  let beansKnowledgeState=null;
  let beansVoiceMode=false;
  let beansVoiceRecorder=null;
  let beansVoiceStream=null;
  let beansVoiceChunks=[];
  let beansVoicePlayer=null;
  let beansVoiceChoice="official", beansSpeechMuted=false, beansSpeechGeneration=0, beansSpeechController=null;
  const speechStop=beansPanel.querySelector("[data-nbl-speech-stop]");
  const speechMute=beansPanel.querySelector("[data-nbl-speech-mute]");
  const voiceSettings=beansPanel.querySelector("[data-nbl-voice-settings]");
  const voiceChoice=beansPanel.querySelector("[data-nbl-voice-choice]");
  let activeSpeechText=null, speechNeedsPlay=false;
  const speechReadLabels=()=>{for(const button of beansLog.querySelectorAll('[data-nbl-read-reply]')){const active=activeSpeechText!==null&&button.beansReplyText===activeSpeechText;button.textContent=active?(speechNeedsPlay?'Play audio':'Stop talking'):'Read';button.setAttribute('aria-label',active?(speechNeedsPlay?'Play Beans audio':'Stop talking'):'Read Beans reply aloud');button.setAttribute('aria-pressed',String(active));}};
  const stopBeansSpeech=({announce=false}={})=>{
    activeSpeechText=null;
    speechNeedsPlay=false;
    speechReadLabels();
    beansSpeechGeneration++;
    beansSpeechController?.abort();beansSpeechController=null;
    if(beansVoicePlayer){try{beansVoicePlayer.pause();beansVoicePlayer.removeAttribute("src");beansVoicePlayer.load();}catch{}beansVoicePlayer=null;}
    try{window.speechSynthesis?.cancel();}catch{}
    speechStop.hidden=true;
    if(announce)beansStatus.textContent="Beans stopped talking.";
  };
  const syncSpeechMute=()=>{speechMute.hidden=!beansVoiceMode;speechMute.setAttribute("aria-pressed",String(beansSpeechMuted));speechMute.textContent=beansSpeechMuted?"Unmute auto speech":"Mute auto speech";};
  speechStop.addEventListener("click",()=>stopBeansSpeech({announce:true}));
  speechMute.addEventListener("click",()=>{beansSpeechMuted=!beansSpeechMuted;if(beansSpeechMuted)stopBeansSpeech();syncSpeechMute();beansStatus.textContent=beansSpeechMuted?"Automatic speech muted.":"Automatic speech unmuted.";});
  voiceChoice.addEventListener("change",()=>{stopBeansSpeech();beansVoiceChoice=voiceChoice.value==="device"?"device":"official";});
  beansPanel.querySelector("[data-nbl-voice-settings-close]").addEventListener("click",()=>{voiceSettings.hidden=true;});
  const resetBeansVoice=()=>{stopBeansSpeech();beansVoiceChoice="official";voiceChoice.value="official";beansVoiceMode=false;beansSpeechMuted=false;voiceSettings.hidden=true;syncSpeechMute();};
  window.addEventListener("pagehide",()=>stopBeansSpeech());
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stopBeansSpeech();});
  let activeBeansChatController=null;
  const beansArtifactUrls=new Set();
  window.addEventListener("pagehide",()=>{
    for(const url of beansArtifactUrls) URL.revokeObjectURL(url);
    beansArtifactUrls.clear();
  },{once:true});

  const setBeansBusy=busy=>{
    beansForm.toggleAttribute("aria-busy",Boolean(busy));
    beansSubmit.disabled=Boolean(busy);
    beansStop.hidden=!busy;
  };

  const cancelActiveBeansChat=({announce=false}={})=>{
    if(activeBeansChatController){
      activeBeansChatController.abort();
      activeBeansChatController=null;
    }
    setBeansBusy(false);
    if(announce) beansStatus.textContent="Stopped. Your message stays in this conversation.";
  };

  const modalInertState=new Map();
  const setModalIsolation=(panel,open)=>{
    for(const child of [...document.body.children]){
      if(child===panel||child.tagName==="SCRIPT") continue;
      if(open){
        if(!modalInertState.has(child)) modalInertState.set(child,Boolean(child.inert));
        child.inert=true;
      }else if(modalInertState.has(child)){
        child.inert=modalInertState.get(child);
        modalInertState.delete(child);
      }
    }
  };

  const copyBeansText=async value=>{
    const text=String(value||"");
    if(!text) return false;
    try{
      await navigator.clipboard.writeText(text);
      return true;
    }catch{
      const area=document.createElement("textarea");
      area.value=text;
      area.setAttribute("readonly","");
      area.style.position="fixed";
      area.style.opacity="0";
      document.body.appendChild(area);
      area.select();
      let copied=false;
      try{copied=document.execCommand("copy");}catch{}
      area.remove();
      return copied;
    }
  };

  const appendBeansInline=(host,value)=>{
    const text=String(value||"");
    const pattern=/(`[^`\n]+`|\*\*(?=\S)[^*\n]+?(?<=\S)\*\*|https?:\/\/[^\s<]+)/g;
    let cursor=0;
    for(const match of text.matchAll(pattern)){
      const index=match.index??0;
      if(index>cursor) host.append(document.createTextNode(text.slice(cursor,index)));
      const token=match[0];
      if(token.startsWith("`")&&token.endsWith("`")){
        const code=document.createElement("code");
        code.textContent=token.slice(1,-1);
        host.append(code);
      }else if(token.startsWith("**")&&token.endsWith("**")){
        // Limited Markdown only: create real text/semantic elements, never parse HTML.
        const strong=document.createElement("strong");
        appendBeansInline(strong,token.slice(2,-2));
        host.append(strong);
      }else{
        try{
          const url=new URL(token);
          if(url.protocol==="http:"||url.protocol==="https:"){
            const link=document.createElement("a");
            link.href=url.href;
            link.target="_blank";
            link.rel="noopener noreferrer";
            link.textContent=token;
            host.append(link);
          }else host.append(document.createTextNode(token));
        }catch{host.append(document.createTextNode(token));}
      }
      cursor=index+token.length;
    }
    if(cursor<text.length) host.append(document.createTextNode(text.slice(cursor)));
  };

  const renderBeansContent=(host,value)=>{
    host.replaceChildren();
    const text=String(value||"").replace(/\r\n/g,"\n");
    const segments=text.split("```");
    for(let index=0;index<segments.length;index++){
      const segment=segments[index];
      if(!segment) continue;
      if(index%2===1){
        const newline=segment.indexOf("\n");
        const maybeLanguage=newline>=0?segment.slice(0,newline).trim():"";
        const codeText=(newline>=0&&/^[a-z0-9_+#.-]{1,24}$/i.test(maybeLanguage)?segment.slice(newline+1):segment).replace(/\n$/,"");
        const block=document.createElement("div");
        block.className="nbl-beans-code";
        const toolbar=document.createElement("div");
        toolbar.className="nbl-beans-code-head";
        const label=document.createElement("span");
        label.textContent=(newline>=0&&/^[a-z0-9_+#.-]{1,24}$/i.test(maybeLanguage)?maybeLanguage:"code");
        const copy=document.createElement("button");
        copy.type="button";
        copy.textContent="Copy";
        copy.addEventListener("click",async()=>{
          const ok=await copyBeansText(codeText);
          copy.textContent=ok?"Copied":"Copy";
          window.setTimeout(()=>{copy.textContent="Copy";},1200);
        });
        toolbar.append(label,copy);
        const pre=document.createElement("pre");
        const code=document.createElement("code");
        code.textContent=codeText;
        pre.append(code);
        block.append(toolbar,pre);
        host.append(block);
        continue;
      }

      let list=null;
      let listType="";
      for(const rawLine of segment.split("\n")){
        const line=rawLine.trimEnd();
        if(!line.trim()){
          list=null;
          listType="";
          continue;
        }
        const bullet=line.match(/^\s*[-*]\s+(.+)$/);
        const numbered=line.match(/^\s*\d+[.)]\s+(.+)$/);
        const heading=line.match(/^\s*#{1,3}\s+(.+)$/);
        if(bullet||numbered){
          const type=bullet?"ul":"ol";
          if(!list||listType!==type){
            list=document.createElement(type);
            listType=type;
            host.append(list);
          }
          const item=document.createElement("li");
          appendBeansInline(item,(bullet||numbered)[1]);
          list.append(item);
          continue;
        }
        list=null;
        listType="";
        if(heading){
          const h=document.createElement("h4");
          appendBeansInline(h,heading[1]);
          host.append(h);
          continue;
        }
        const p=document.createElement("p");
        appendBeansInline(p,line);
        host.append(p);
      }
    }
  };

  const appendBeansServiceActions=(host,items)=>{
    if(!Array.isArray(items)) return;
    const destinations=new Set(["/studio/","/books.html","/reader.html","/book-creator.html","/studio/creator.html","/studio/my-creations.html","/pulse/","/messenger/","/account.html","/clothing.html"]);
    const seen=new Set();
    const group=document.createElement("div");
    group.className="nbl-beans-service-actions";
    group.setAttribute("role","group");
    group.setAttribute("aria-label","NBL services");
    for(const item of items.slice(0,20)){
      if(typeof item?.label!=="string"||typeof item?.url!=="string"||item.url.length>600) continue;
      const label=item.label.trim();
      if(!label||label.length>90) continue;
      let url;
      try{url=new URL(item.url);}catch{continue;}
      if(url.username||url.password||url.hash) continue;
      const officialExternalGuide=url.href==="https://kidz.newbeansland.org/"||url.href==="https://nblworld.com/";
      if(!officialExternalGuide&&(url.origin!=="https://newbeansland.org"||!destinations.has(url.pathname))) continue;
      // Only published music tracks and private creation job selectors may
      // carry parameters. My Creations still authenticates and checks ownership.
      if(url.search){
        const musicTrack=url.pathname==="/studio/"&&url.searchParams.size===1&&/^[a-z0-9-]{1,64}$/.test(url.searchParams.get("track")||"");
        const creationJob=url.pathname==="/studio/my-creations.html"&&url.searchParams.size===1&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(url.searchParams.get("job")||"");
        if(!musicTrack&&!creationJob) continue;
      }
      if(seen.has(url.href)) continue;
      seen.add(url.href);
      const link=document.createElement("a");
      link.href=url.href;
      link.target="_blank";
      link.rel="noopener noreferrer";
      link.textContent=label;
      group.append(link);
      if(seen.size===4) break;
    }
    if(group.childElementCount) host.append(group);
  };

  const appendBeansMessage=(role,content,speaker="Beans",serviceActions=[],privateReply=false)=>{
    const wrap=document.createElement("div");
    wrap.className=`nbl-beans-message ${role==="assistant"?"is-beans":"is-user"}`;
    const who=document.createElement("strong");
    who.textContent=role==="assistant"?(speaker||"Beans"):"You";
    const body=document.createElement("div");
    body.className="nbl-beans-message-body";
    if(role==="assistant"){
      renderBeansContent(body,content);
      appendBeansServiceActions(body,serviceActions);
    }
    else{
      const p=document.createElement("p");
      p.textContent=content;
      body.append(p);
    }
    wrap.append(who,body);
    if(role==="assistant"){
      const actions=document.createElement("div");
      actions.className="nbl-beans-message-actions";
      const copy=document.createElement("button");
      copy.type="button";
      copy.textContent="Copy";
      copy.setAttribute("aria-label","Copy Beans reply");
      copy.addEventListener("click",async()=>{
        const ok=await copyBeansText(content);
        copy.textContent=ok?"Copied":"Copy";
        window.setTimeout(()=>{copy.textContent="Copy";},1200);
      });
      const read=document.createElement("button");
      read.type="button";
      read.textContent="Read";
      read.setAttribute("aria-label","Read Beans reply aloud");
      read.dataset.nblReadReply="true";read.beansReplyText=String(content||"").trim();
      read.setAttribute("aria-pressed","false");
      read.addEventListener("click",()=>{if(activeSpeechText===read.beansReplyText){if(speechNeedsPlay&&beansVoicePlayer){void playPreparedBeansAudio(beansVoicePlayer,beansSpeechGeneration);return;}stopBeansSpeech({announce:true});return;}void speakBeansReply(content);});
      actions.append(copy);
      if(!privateReply) actions.append(read);
      wrap.append(actions);
    }
    beansLog.appendChild(wrap);
    beansLog.scrollTop=beansLog.scrollHeight;
    return wrap;
  };

  const appendBeansSources=sources=>{
    const list=Array.isArray(sources)?sources.filter(item=>item&&typeof item.url==="string"&&/^https?:\/\//i.test(item.url)).slice(0,8):[];
    if(!list.length) return;
    const box=document.createElement("div");
    box.setAttribute("aria-label","Beans web sources");
    box.style.margin="8px 0 14px";
    box.style.padding="10px 12px";
    box.style.border="1px solid rgba(255,255,255,.12)";
    box.style.borderRadius="12px";
    box.style.background="rgba(255,255,255,.035)";
    const label=document.createElement("strong");
    label.textContent="Sources";
    label.style.display="block";
    label.style.marginBottom="6px";
    box.appendChild(label);
    for(const item of list){
      const a=document.createElement("a");
      a.href=item.url;
      a.target="_blank";
      a.rel="noopener noreferrer";
      a.textContent=String(item.title||item.url).slice(0,160);
      a.style.display="block";
      a.style.margin="4px 0";
      a.style.color="inherit";
      a.style.textDecoration="underline";
      box.appendChild(a);
    }
    beansLog.appendChild(box);
    beansLog.scrollTop=beansLog.scrollHeight;
  };

  const appendBeansFileSources=sources=>{
    const list=Array.isArray(sources)?sources.filter(item=>item&&typeof item.filename==="string").slice(0,8):[];
    if(!list.length) return;
    const box=document.createElement("div");
    box.setAttribute("aria-label","Beans saved knowledge sources");
    box.style.margin="8px 0 14px";
    box.style.padding="10px 12px";
    box.style.border="1px solid rgba(255,255,255,.12)";
    box.style.borderRadius="12px";
    box.style.background="rgba(255,255,255,.035)";
    const label=document.createElement("strong");
    label.textContent="Saved knowledge";
    label.style.display="block";
    label.style.marginBottom="6px";
    box.appendChild(label);
    for(const item of list){
      const row=document.createElement("div");
      row.textContent=String(item.filename||"Saved file").slice(0,180);
      row.style.margin="4px 0";
      box.appendChild(row);
    }
    beansLog.appendChild(box);
    beansLog.scrollTop=beansLog.scrollHeight;
  };

  const appendBeansImages=images=>{
    const list=Array.isArray(images)?images.filter(src=>typeof src==="string"&&src.startsWith("data:image/")).slice(0,2):[];
    for(const src of list){
      const figure=document.createElement("figure");
      figure.className="nbl-beans-generated";
      const img=document.createElement("img");
      img.src=src;
      img.alt="Image created by Beans";
      img.loading="eager";
      figure.appendChild(img);
      beansLog.appendChild(figure);
    }
    if(list.length) beansLog.scrollTop=beansLog.scrollHeight;
  };

  const appendBeansArtifacts=artifacts=>{
    const list=Array.isArray(artifacts)?artifacts.filter(item=>item&&typeof item.data==="string"&&item.data.length>0).slice(0,3):[];
    if(!list.length) return;
    const box=document.createElement("div");
    box.setAttribute("aria-label","Files created by Beans");
    box.style.margin="8px 0 14px";
    box.style.padding="10px 12px";
    box.style.border="1px solid rgba(255,255,255,.12)";
    box.style.borderRadius="12px";
    box.style.background="rgba(255,255,255,.035)";
    const label=document.createElement("strong");
    label.textContent="Files from Beans";
    label.style.display="block";
    label.style.marginBottom="6px";
    box.appendChild(label);
    for(const item of list){
      try{
        const raw=atob(String(item.data||""));
        const bytes=new Uint8Array(raw.length);
        for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
        const mime=String(item.mime||"application/octet-stream").slice(0,160);
        const filename=String(item.filename||"Beans-file").replace(/[\\/:*?"<>|]+/g,"-").slice(0,180)||"Beans-file";
        const blob=new Blob([bytes],{type:mime});
        const url=URL.createObjectURL(blob);
        beansArtifactUrls.add(url);
        const row=document.createElement("div");
        row.style.margin="6px 0";
        const link=document.createElement("a");
        link.href=url;
        link.download=filename;
        link.textContent=`Download ${filename}`;
        link.style.color="inherit";
        link.style.textDecoration="underline";
        row.appendChild(link);
        const size=Number(item.sizeBytes||bytes.byteLength);
        if(Number.isFinite(size)&&size>0){
          const meta=document.createElement("small");
          meta.textContent=` · ${(size/(1024*1024)).toFixed(size>=1024*1024?1:2)} MB`;
          row.appendChild(meta);
        }
        box.appendChild(row);
      }catch{}
    }
    if(box.children.length>1){
      beansLog.appendChild(box);
      beansLog.scrollTop=beansLog.scrollHeight;
    }
  };

  const setNblQuickMenu=open=>{
    if(nblQuickTimer!==null){window.clearTimeout(nblQuickTimer);nblQuickTimer=null;}
    nblQuickSelector.hidden=!open;
    nblQuickToggle.setAttribute("aria-expanded",open?"true":"false");
    if(open)nblQuickTimer=window.setTimeout(()=>{
      nblQuickTimer=null;
      if(!nblQuickSelector.matches(":focus-within")&&!nblQuickSelector.matches(":hover"))setNblQuickMenu(false);
    },2000);
  };
  const setBeansToolMenu=open=>{
    if(open&&!stillTools.hidden)setStillVisualTools(false);
    beansToolsMenu.hidden=!open;
    beansToolsToggle.setAttribute("aria-expanded",open?"true":"false");
  };

  const renderBeansToolState=()=>{
    const labels={web:"Live web",code:"Code / data",artifact:"Create file",image:"Create image",knowledge:"Saved knowledge",grey:"Professor Grey™",auto:"Auto"};
    const hasSpecial=beansToolMode!=="auto";
    beansToolModeLabel.textContent=labels[beansToolMode]||"Auto";
    beansToolState.hidden=!hasSpecial;
    beansAttachmentsEl.hidden=!beansAttachments.length;
    beansAttachmentsEl.replaceChildren();
    for(const [index,item] of beansAttachments.entries()){
      const chip=document.createElement("span");
      chip.className="nbl-beans-attachment-chip";
      const label=document.createElement("span");
      label.textContent=item.name;
      const remove=document.createElement("button");
      remove.type="button";
      remove.setAttribute("aria-label",`Remove ${item.name}`);
      remove.textContent="×";
      remove.addEventListener("click",()=>{
        beansAttachments.splice(index,1);
        renderBeansToolState();
      });
      chip.append(label,remove);
      beansAttachmentsEl.appendChild(chip);
    }
  };

  const clearBeansTools=()=>{
    if(!stillTools.hidden)setStillVisualTools(false);
    beansToolMode="auto";
    beansAttachments=[];
    beansFileInput.value="";
    setBeansToolMenu(false);
    renderBeansToolState();
  };

  const fileToBeansAttachment=file=>new Promise((resolve,reject)=>{
    if(!file||file.size>4*1024*1024) return reject(new Error("Each Beans upload must be 4 MB or smaller right now."));
    const reader=new FileReader();
    reader.onerror=()=>reject(new Error("That file could not be read."));
    reader.onload=()=>{
      const value=String(reader.result||"");
      const comma=value.indexOf(",");
      if(comma<0) return reject(new Error("That file could not be prepared."));
      resolve({name:file.name||"attachment",mime:file.type||"application/octet-stream",data:value.slice(comma+1),size:file.size});
    };
    reader.readAsDataURL(file);
  });

  const addBeansFiles=async files=>{
    const incoming=[...(files||[])].slice(0,3);
    const next=[...beansAttachments];
    let total=next.reduce((sum,item)=>sum+Number(item.size||0),0);
    for(const file of incoming){
      if(next.length>=3) break;
      if(total+file.size>8*1024*1024) throw new Error("Beans can take up to 8 MB across this message right now.");
      const item=await fileToBeansAttachment(file);
      next.push(item);
      total+=item.size;
    }
    beansAttachments=next;
    renderBeansToolState();
    beansStatus.textContent=`${beansAttachments.length} attachment${beansAttachments.length===1?"":"s"} ready. verified membership is required to send them.`;
  };

  const callBeansUtility=async(route,body={},signal)=>{
    const token=await getNblBeansAuthToken();
    if(!token) throw new Error("Sign in with your NBL account first.");
    const response=await fetch(`${NBL_CHAT_GATEWAY_API}${route}`,{
      signal,
      method:"POST",
      headers:{Accept:"application/json","Content-Type":"application/json",Authorization:`Bearer ${token}`},
      body:JSON.stringify(body),
      cache:"no-store"
    });
    const payload=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(payload?.message||"That Beans tool is temporarily unavailable.");
    return payload;
  };


  // Still is a visual capability of Beans, never another public chat or model.
  // It uses the same Clerk identity and server-side NBL Connect authorization as /account.html.
  const stillConnect=async(payload)=>{
    const token=await getNblBeansAuthToken();
    if(!token)throw Error("Sign in with your NBL account to connect Canva.");
    const response=await fetch(`${NBL_CORE_API}/connect`,{
      method:"POST",
      headers:{"Content-Type":"application/json",Accept:"application/json",Authorization:"Bearer "+token},
      body:JSON.stringify(payload),
      cache:"no-store"
    });
    const body=await response.json().catch(()=>({}));
    if(!response.ok||body?.ok===false)throw Error(body?.message||"The Canva connection is unavailable.");
    return body;
  };
  const stillEditorUrl=value=>{
    const url=new URL(String(value||""));
    if(url.protocol!=="https:"||url.hostname!=="www.canva.com"||
       !(url.pathname.startsWith("/design/")||url.pathname.startsWith("/api/design/")))
      throw Error("Canva returned an untrusted design link.");
    return url.href;
  };
  const stillButton=(label,action,disabled=false)=>{
    const el=document.createElement("button");
    el.type="button";el.textContent=label;el.disabled=disabled;el.addEventListener("click",action);
    return el;
  };
  const stillOpenCanvaAuth=async(button)=>{
    button.disabled=true;
    try{
      const result=await stillConnect({operation:"canva_begin"});
      const target=new URL(result.authorizationUrl);
      if(target.protocol!=="https:"||target.hostname!=="www.canva.com")throw Error("Invalid Canva authorization destination.");
      // Resume the same signed-in member’s Still panel after the approved callback.
      try{sessionStorage.setItem(stillResumeKey,JSON.stringify({userId:currentClerkUserId(),expiresAt:Date.now()+15*60*1000}));}catch{}
      location.assign(target.href);
    }catch(error){stillStatus.textContent=error.message||"Canva sign-in is unavailable.";button.disabled=false;}
  };
  const stillShowDesigns=async(button,identity,version)=>{
    button.disabled=true;stillStatus.textContent="Beans is checking your Canva designs…";
    stillDesigns.replaceChildren();stillDesigns.hidden=true;
    try{
      const data=await stillConnect({operation:"canva_designs"});
      if(version!==stillRequestVersion||identity!==currentClerkUserId()||stillTools.hidden)return;
      const items=Array.isArray(data.designs)?data.designs:[];
      for(const item of items){
        let link;
        try{link=stillEditorUrl(item.editUrl);}catch{continue;}
        const a=document.createElement("a");
        a.href=link;a.target="_blank";a.rel="noopener noreferrer";
        a.textContent=String(item.title||"Canva design").slice(0,140)+" · Open in Canva";
        stillDesigns.append(a);
      }
      stillDesigns.hidden=!stillDesigns.childElementCount;
      stillStatus.textContent=items.length?"Your own Canva designs are listed below.":"No accessible Canva designs yet.";
    }catch(error){if(version===stillRequestVersion)stillStatus.textContent=error.message||"Canva designs aren't available.";}
    finally{button.disabled=false;}
  };
  const stillCreateCanva=async(button,title,size,identity,version)=>{
    button.disabled=true;stillStatus.textContent="Beans is creating a blank design in your Canva account…";
    try{
      const data=await stillConnect({operation:"canva_create_design",format:size.value,title:title.value.trim()||"Still · NBL design"});
      if(version!==stillRequestVersion||identity!==currentClerkUserId()||stillTools.hidden)return;
      const link=stillEditorUrl(data?.design?.editUrl);
      const a=document.createElement("a");
      a.href=link;a.target="_blank";a.rel="noopener noreferrer";a.textContent="Open your new Canva design";
      stillDesigns.replaceChildren(a);stillDesigns.hidden=false;
      const message='I created "'+String(data.design.title||"your design").slice(0,100)+'" in your own Canva account. Open it above to edit. Still is my visual tool, and NBL did not charge for this Canva action.';
      appendBeansMessage("assistant",message);
      beansHistory.push({role:"assistant",content:message});
      stillStatus.textContent="Created in your Canva account. No NBL charge.";
    }catch(error){if(version===stillRequestVersion)stillStatus.textContent=error.message||"Still could not create the Canva design.";}
    finally{button.disabled=false;}
  };
  const loadStillVisualTools=async()=>{
    const version=++stillRequestVersion,identity=currentClerkUserId();
    stillControls.replaceChildren();stillDesigns.replaceChildren();stillDesigns.hidden=true;
    stillStatus.textContent="Checking your Canva connection…";
    try{
      const state=await stillConnect({operation:"status"});
      if(version!==stillRequestVersion||identity!==currentClerkUserId()||stillTools.hidden)return;
      const configured=(state.providers||[]).some(x=>x.id==="canva"&&x.configured);
      const connected=(state.connections||[]).find(x=>x.provider==="canva");
      if(!configured){
        stillStatus.textContent="Canva linking is not enabled for this account yet. You can still use Beans to create images.";
        return;
      }
      if(!connected){
        stillStatus.textContent="Connect your own Canva account once to use its designs with Beans.";
        stillControls.append(stillButton("Connect my Canva",e=>stillOpenCanvaAuth(e.currentTarget)));
        return;
      }
      stillStatus.textContent="Canva connected: "+String(connected.label||"Your Canva account").slice(0,90)+". You are still talking to Beans.";
      stillControls.append(stillButton("Show my Canva designs",e=>stillShowDesigns(e.currentTarget,identity,version)));
      stillControls.append(stillButton("Disconnect Canva",async e=>{
        const button=e.currentTarget;
        if(!confirm("Disconnect your Canva account from NBL?"))return;
        button.disabled=true;
        try{await stillConnect({operation:"canva_disconnect"});if(version===stillRequestVersion&&identity===currentClerkUserId()&&!stillTools.hidden)await loadStillVisualTools();}
        catch(error){if(version===stillRequestVersion&&identity===currentClerkUserId()&&!stillTools.hidden)stillStatus.textContent=error.message||"Canva could not be disconnected.";}
        finally{button.disabled=false;}
      }));
      if(state.canvaDesignWriteAvailable===true){
        // Existing read-only grants need a fresh user-approved OAuth consent for creation.
        stillControls.append(stillButton("Reconnect Canva for design permission",e=>stillOpenCanvaAuth(e.currentTarget)));
        const label=document.createElement("label");label.textContent="New design title";
        const title=document.createElement("input");title.type="text";title.maxLength=120;
        title.placeholder="My NBL design";label.append(title);
        const sizes=document.createElement("select");sizes.setAttribute("aria-label","New Canva design format");
        for(const [val,name] of [["square","Square"],["portrait","Social portrait"],["story","Story"],["landscape","Landscape"],["book_cover","Book cover artwork"]]){
          const option=document.createElement("option");option.value=val;option.textContent=name;sizes.append(option);
        }
        stillControls.append(label,sizes,stillButton("Create in my Canva",e=>stillCreateCanva(e.currentTarget,title,sizes,identity,version)));
      }else{
        const note=document.createElement("p");note.textContent="Canva creation is held until its NBL authorization checks pass. You can view your designs now.";
        stillControls.append(note);
      }
    }catch(error){
      if(version!==stillRequestVersion||identity!==currentClerkUserId()||stillTools.hidden)return;
      stillStatus.textContent=error.message||"Canva connection couldn't be checked.";
      const link=document.createElement("a");link.href="/account.html#nblConnectCard";link.textContent="Manage Canva in my NBL account";
      stillControls.append(link);
    }
  };
  const setStillVisualTools=open=>{
    stillTools.hidden=!open;
    if(open){stillTools.scrollTop=0;stillTools.focus({preventScroll:true});void loadStillVisualTools();}
    else{stillRequestVersion++;stillControls.replaceChildren();stillDesigns.replaceChildren();stillDesigns.hidden=true;}
  };
  stillClose.addEventListener("click",()=>{setStillVisualTools(false);beansInput.focus({preventScroll:true});});
  stillTools.addEventListener("keydown",event=>{if(event.key==="Escape"){event.preventDefault();event.stopPropagation();setStillVisualTools(false);beansInput.focus({preventScroll:true});}});

  const renderBeansKnowledge=state=>{
    beansKnowledgeState=state&&typeof state==="object"?state:null;
    const files=Array.isArray(beansKnowledgeState?.files)?beansKnowledgeState.files:[];
    beansKnowledgeEl.replaceChildren();
    if(!beansKnowledgeState){
      beansKnowledgeEl.hidden=true;
      return;
    }
    const head=document.createElement("div");
    head.className="nbl-beans-knowledge-head";
    const usedMb=(Number(beansKnowledgeState?.totalBytes||0)/(1024*1024)).toFixed(1);
    head.textContent=`Saved knowledge · ${files.length}/20 files · ${usedMb}/50 MB`;
    beansKnowledgeEl.appendChild(head);
    if(!files.length){
      const empty=document.createElement("span");
      empty.className="nbl-beans-attachment-chip";
      empty.textContent="No saved knowledge files yet.";
      beansKnowledgeEl.appendChild(empty);
    }
    for(const item of files){
      const chip=document.createElement("span");
      chip.className="nbl-beans-attachment-chip";
      const label=document.createElement("span");
      const status=item?.status==="completed"?"ready":item?.status==="failed"?"failed":"processing";
      label.textContent=`${String(item?.filename||"Saved file").slice(0,140)} · ${status}`;
      const remove=document.createElement("button");
      remove.type="button";
      remove.setAttribute("aria-label",`Remove ${String(item?.filename||"saved file")}`);
      remove.textContent="×";
      remove.addEventListener("click",async()=>{
        remove.disabled=true;
        try{
          beansStatus.textContent="Removing saved knowledge…";
          const payload=await callBeansUtility("/knowledge/delete",{fileId:String(item?.id||"")});
          renderBeansKnowledge(payload?.knowledge);
          beansStatus.textContent="Saved knowledge file removed.";
        }catch(error){
          beansStatus.textContent=error?.message||"That saved file could not be removed.";
          remove.disabled=false;
        }
      });
      chip.append(label,remove);
      beansKnowledgeEl.appendChild(chip);
    }
    beansKnowledgeEl.hidden=false;
  };

  const loadBeansKnowledge=async()=>{
    beansStatus.textContent="Checking saved knowledge…";
    const payload=await callBeansUtility("/knowledge/status");
    renderBeansKnowledge(payload?.knowledge);
    beansStatus.textContent="Saved knowledge is ready.";
    return payload?.knowledge||null;
  };

  const uploadBeansKnowledgeFile=async file=>{
    if(!file) return;
    beansStatus.textContent="Saving file to Beans knowledge…";
    const item=await fileToBeansAttachment(file);
    const payload=await callBeansUtility("/knowledge/upload",{
      file:{name:item.name,mime:item.mime,data:item.data}
    });
    renderBeansKnowledge(payload?.knowledge);
    beansStatus.textContent=payload?.uploaded?.status==="completed"
      ?"Saved knowledge file is ready."
      :"Saved knowledge file is processing. Beans will search it when ready.";
  };

  const browserBeansDictation=()=>{
    const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SpeechRecognition){
      beansStatus.textContent="Voice dictation is not available in this browser.";
      return;
    }
    const recognition=new SpeechRecognition();
    recognition.lang=navigator.language||"en-US";
    recognition.interimResults=false;
    recognition.maxAlternatives=1;
    beansMic.disabled=true;
    beansStatus.textContent="Listening…";
    recognition.onresult=event=>{
      const text=event.results?.[0]?.[0]?.transcript||"";
      if(text) beansInput.value=(beansInput.value.trim()?beansInput.value.trim()+" ":"")+text;
    };
    recognition.onerror=()=>{beansStatus.textContent="I couldn't hear that clearly. You can type instead.";};
    recognition.onend=()=>{
      beansMic.disabled=false;
      if(beansInput.value.trim()) beansStatus.textContent="Dictation added. Send when ready.";
      beansInput.focus();
    };
    recognition.start();
  };

  const plusVoiceEligible=async()=>{
    try{
      const result=await requestNblMeter();
      const meter=result?.meter||null;
      // Membership is verified by the server-side meter, never by an editable
      // browser flag. A previously canceled membership is valid only through
      // its paid-through date; Learning remains a separate entitlement.
      const active=Boolean(["active","canceled","grace"].includes(String(meter?.membershipStatus||"").toLowerCase())
        &&meter?.paidPeriodEnd&&Date.parse(meter.paidPeriodEnd)>Date.now());
      return Boolean(!result?.signInRequired&&(meter?.privileged||(active&&["beans","chat_plus"].includes(meter?.planKey))));
    }catch{return false;}
  };

  const blobToBase64=blob=>new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onerror=()=>reject(new Error("That recording could not be prepared."));
    reader.onload=()=>{
      const value=String(reader.result||"");
      const comma=value.indexOf(",");
      resolve(comma>=0?value.slice(comma+1):"");
    };
    reader.readAsDataURL(blob);
  });

  const stopBeansVoiceTracks=()=>{
    try{beansVoiceStream?.getTracks?.().forEach(track=>track.stop());}catch{}
    beansVoiceStream=null;
  };

  const toggleBeansVoiceRecording=async()=>{
    stopBeansSpeech();
    if(beansVoiceRecorder?.state==="recording"){
      beansVoiceRecorder.stop();
      return;
    }
    if(!(await plusVoiceEligible())){
      browserBeansDictation();
      return;
    }
    if(!navigator.mediaDevices?.getUserMedia||!("MediaRecorder" in window)){
      browserBeansDictation();
      return;
    }
    try{
      beansVoiceStream=await navigator.mediaDevices.getUserMedia({audio:true});
      const preferred=MediaRecorder.isTypeSupported?.("audio/webm;codecs=opus")
        ?"audio/webm;codecs=opus"
        :MediaRecorder.isTypeSupported?.("audio/webm")
          ?"audio/webm"
          :MediaRecorder.isTypeSupported?.("audio/mp4")
            ?"audio/mp4"
            :"";
      beansVoiceChunks=[];
      beansVoiceRecorder=preferred?new MediaRecorder(beansVoiceStream,{mimeType:preferred}):new MediaRecorder(beansVoiceStream);
      beansVoiceRecorder.addEventListener("dataavailable",event=>{if(event.data?.size) beansVoiceChunks.push(event.data);});
      beansVoiceRecorder.addEventListener("stop",async()=>{
        const recorder=beansVoiceRecorder;
        beansVoiceRecorder=null;
        stopBeansVoiceTracks();
        beansMic.disabled=true;
        beansStatus.textContent="Beans is transcribing…";
        try{
          const mime=String(recorder?.mimeType||"audio/webm").split(";")[0]||"audio/webm";
          const blob=new Blob(beansVoiceChunks,{type:mime});
          beansVoiceChunks=[];
          const data=await blobToBase64(blob);
          const ext=mime==="audio/mp4"?"m4a":mime==="audio/wav"?"wav":"webm";
          const payload=await callBeansUtility("/voice/transcribe",{audio:{name:`beans-voice.${ext}`,mime,data}});
          const text=String(payload?.text||"").trim();
          if(text) beansInput.value=(beansInput.value.trim()?beansInput.value.trim()+" ":"")+text;
          beansStatus.textContent=text?"Dictation added. Send when ready.":"I couldn't hear that clearly.";
        }catch(error){
          beansStatus.textContent=error?.message||"Beans could not transcribe that recording.";
        }finally{
          beansMic.disabled=false;
          beansInput.focus();
        }
      },{once:true});
      beansVoiceRecorder.start();
      beansStatus.textContent="Beans is listening… tap the mic again to stop.";
    }catch{
      stopBeansVoiceTracks();
      browserBeansDictation();
    }
  };

  const playPreparedBeansAudio=async(player,generation)=>{
    const current=()=>generation===beansSpeechGeneration&&player===beansVoicePlayer;
    if(!current())return;
    speechNeedsPlay=false;speechReadLabels();
    let timer;
    try{
      await Promise.race([player.play(),new Promise((_,reject)=>{timer=window.setTimeout(()=>reject(new Error("Audio playback timed out.")),12000);})]);
      if(current())beansStatus.textContent="Beans is speaking.";
    }catch(error){
      if(!current())return;
      if(error?.name==="NotAllowedError"){
        speechNeedsPlay=true;speechReadLabels();
        beansStatus.textContent="Beans audio is ready. Click Play audio on the reply to listen.";
      }else{
        stopBeansSpeech();beansStatus.textContent="Beans audio could not play. Reply stays in text.";
      }
    }finally{window.clearTimeout(timer);}
  };

  const speakBeansReply=async(text,{automatic=false}={})=>{
    const value=String(text||"").trim();
    if(!value||(automatic&&(!beansVoiceMode||beansSpeechMuted||beansPanel.hidden)))return;
    stopBeansSpeech();
    const generation=beansSpeechGeneration;
    const current=()=>generation===beansSpeechGeneration;
    const finish=()=>{if(current())stopBeansSpeech();};
    const fail=message=>{if(!current())return;stopBeansSpeech();beansStatus.textContent=message;};
    activeSpeechText=value;
    speechReadLabels();
    speechStop.hidden=Array.from(beansLog.querySelectorAll("[data-nbl-read-reply]")).some(button=>button.beansReplyText===value);
    if(beansVoiceChoice==="device"){
      try{
        if(!("speechSynthesis" in window))throw Error("Device voice unavailable.");
        const utterance=new SpeechSynthesisUtterance(value);
        utterance.onend=finish;utterance.onerror=()=>fail("Selected device voice is unavailable.");
        window.speechSynthesis.speak(utterance);
      }catch(error){fail(error?.message||"Selected device voice is unavailable.");}
      return;
    }
    const controller=new AbortController();beansSpeechController=controller;
    beansStatus.textContent="Preparing Beans’ official voice…";
    let timeout;
    try{
      const payload=await Promise.race([callBeansUtility("/voice/speak",{text:value},controller.signal),new Promise((_,reject)=>{timeout=window.setTimeout(()=>{controller.abort();reject(new Error("Voice request timed out."));},75000);})]);
      if(!current())return;
      if(payload?.voiceProvider!=="ElevenLabs"||typeof payload.audio!=="string"||!payload.audio.startsWith("data:audio/"))throw Error("Official voice response could not be verified.");
      const player=new Audio(payload.audio);beansVoicePlayer=player;
      player.addEventListener("ended",finish,{once:true});
      player.addEventListener("error",()=>fail("Beans’ official voice could not play. Reply stays in text."),{once:true});
      await playPreparedBeansAudio(player,generation);
    }catch(error){
      if(current())fail("Beans’ official voice is unavailable. Reply stays in text. "+(error?.message||""));
    }finally{window.clearTimeout(timeout);}
  };


  const startBeansDictation=()=>{ void toggleBeansVoiceRecording(); };

  const getSignedInNblIdentity=async()=>{
    try{
      const token=await getNblBeansAuthToken();
      const clerk=nblClerk;
      if(!token||!clerk?.isSignedIn||!clerk.session) return null;
      const userId=String(clerk.user?.id||clerk.session?.user?.id||"signed-in");
      return {userId,token};
    }catch{
      return null;
    }
  };

  const currentClerkUserId=()=>{
    if(!nblClerk?.isSignedIn) return null;
    return String(nblClerk.user?.id||nblClerk.session?.user?.id||"signed-in");
  };

  const invalidateBeansHistoryLoad=()=>{
    beansHistoryRequestGeneration++;
    beansHistoryLoadingFor=null;
  };

  const closeLocalNavigation=()=>beansLog.querySelector("[data-nav-close]")?.click();
  const clearBeansTranscript=status=>{
    closeLocalNavigation();
    beansLog.replaceChildren();
    beansHistory.length=0;
    beansHistory.push({role:"assistant",content:"I'm Beans. What's up?"});
    appendBeansMessage("assistant",beansHistory[0].content);
    beansConversationId=null;
    beansHistoryLoadedFor=null;
    beansStatus.textContent=status;
  };

  const clearPlusTranscript=()=>{
    plusHistory.length=0;
    plusHistory.push({role:"assistant",content:"Choose your course and ask me about the lesson."});
    plusLog.replaceChildren();
    appendPlusMessage("assistant",plusHistory[0].content);
  };

  const loadSignedInBeansHistory=async()=>{
    const knownUserId=currentClerkUserId();
    if(knownUserId&&(beansHistoryLoadedFor===knownUserId||beansHistoryLoadingFor===knownUserId)) return;
    const requestGeneration=++beansHistoryRequestGeneration;
    const accountGeneration=beansAccountGeneration;
    const conversationGeneration=beansConversationGeneration;
    const identity=await getSignedInNblIdentity();
    if(requestGeneration!==beansHistoryRequestGeneration||accountGeneration!==beansAccountGeneration||conversationGeneration!==beansConversationGeneration) return;
    if(!identity){
      beansHistoryLoadedFor=null;
      beansHistoryLoadingFor=null;
      return;
    }
    if(beansHistoryLoadedFor===identity.userId||beansHistoryLoadingFor===identity.userId) return;
    if(currentClerkUserId()!==identity.userId) return;
    beansHistoryLoadingFor=identity.userId;
    let historyAbortTimer=null;
    try{
      const historyController=new AbortController();
      historyAbortTimer=window.setTimeout(()=>historyController.abort(),8000);
      const response=await fetch(`${NBL_ACCOUNT_STORE_API}?action=latest`,{
        headers:{Accept:"application/json",Authorization:`Bearer ${identity.token}`},
        cache:"no-store",
        signal:historyController.signal
      });
      const payload=await response.json().catch(()=>({}));
      if(!response.ok) throw new Error(payload.message||"Saved conversation could not be loaded.");
      const currentUserId=currentClerkUserId();
      if(requestGeneration!==beansHistoryRequestGeneration||accountGeneration!==beansAccountGeneration||conversationGeneration!==beansConversationGeneration||currentUserId!==identity.userId) return;
      const saved=Array.isArray(payload?.messages)?payload.messages:[];
      beansConversationId=payload?.conversation?.id?String(payload.conversation.id):null;
      if(saved.length){
        closeLocalNavigation();
        beansLog.replaceChildren();
        beansHistory.length=0;
        for(const item of saved.slice(-40)){
          const role=item?.role==="assistant"?"assistant":"user";
          const content=String(item?.content||"").trim();
          if(!content) continue;
          beansHistory.push({role,content});
          appendBeansMessage(role,content);
        }
        brieflyShowBeansStatus("Saved conversation restored from your NBL account.");
      }else{
        brieflyShowBeansStatus("Beans recognizes your NBL account. New conversations will save here.");
      }
      beansHistoryLoadedFor=identity.userId;
    }catch(error){
      if(requestGeneration!==beansHistoryRequestGeneration||accountGeneration!==beansAccountGeneration||conversationGeneration!==beansConversationGeneration||error?.name==="AbortError") return;
      beansStatus.textContent=error?.message||"Beans is live. Saved history is temporarily unavailable.";
    }finally{
      if(historyAbortTimer!==null) window.clearTimeout(historyAbortTimer);
      if(requestGeneration===beansHistoryRequestGeneration&&beansHistoryLoadingFor===identity.userId) beansHistoryLoadingFor=null;
    }
  };

  const replaceBeansConversation=(messages,conversationId,{status="Saved conversation opened from your NBL account.",loadedFor=null}={})=>{
    const saved=Array.isArray(messages)?messages:[];
    closeLocalNavigation();
    beansLog.replaceChildren();
    beansHistory.length=0;
    for(const item of saved.slice(-80)){
      const role=item?.role==="assistant"?"assistant":"user";
      const content=String(item?.content||"").trim();
      if(!content) continue;
      beansHistory.push({role,content});
      appendBeansMessage(role,content);
    }
    if(!beansHistory.length){
      const welcome={role:"assistant",content:"I'm Beans. What's up?"};
      beansHistory.push(welcome);
      appendBeansMessage(welcome.role,welcome.content);
    }
    beansConversationId=conversationId?String(conversationId):null;
    if(loadedFor) beansHistoryLoadedFor=loadedFor;
    beansStatus.textContent=status;
  };

  const startNewBeansConversation=()=>{
    stopBeansSpeech();
    cancelActiveBeansChat();
    invalidateBeansHistoryLoad();
    beansConversationGeneration++;
    beansInput.value="";
    const userId=currentClerkUserId();
    clearPlusTranscript();
    replaceBeansConversation(
      [{role:"assistant",content:"I'm Beans. What's up?"}],
      null,
      {
        status:userId?"New Beans conversation started. It will save to your NBL account.":"New Beans conversation started.",
        loadedFor:userId
      }
    );
    setChatMode("beans");
  };

  const loadDrawerConversation=async(id)=>{
    stopBeansSpeech();
    cancelActiveBeansChat();
    invalidateBeansHistoryLoad();
    const requestGeneration=beansHistoryRequestGeneration;
    const accountGeneration=beansAccountGeneration;
    const conversationGeneration=++beansConversationGeneration;
    const userIdAtRequest=currentClerkUserId();
    const identity=await getSignedInNblIdentity();
    if(!identity||requestGeneration!==beansHistoryRequestGeneration||accountGeneration!==beansAccountGeneration||conversationGeneration!==beansConversationGeneration||identity.userId!==userIdAtRequest) return;
    chatDrawerHistoryStatus.textContent="Opening conversation…";
    try{
      const response=await fetch(`${NBL_ACCOUNT_STORE_API}?action=conversation&id=${encodeURIComponent(id)}`,{
        headers:{Accept:"application/json",Authorization:`Bearer ${identity.token}`},
        cache:"no-store"
      });
      const payload=await response.json().catch(()=>({}));
      if(!response.ok) throw new Error(payload?.message||"That conversation could not be opened.");
      if(requestGeneration!==beansHistoryRequestGeneration||accountGeneration!==beansAccountGeneration||conversationGeneration!==beansConversationGeneration||currentClerkUserId()!==identity.userId) return;
      replaceBeansConversation(payload?.messages,id,{loadedFor:identity.userId});
      setChatMode("beans");
      setChatDrawerOpen(false);
    }catch(error){
      if(requestGeneration!==beansHistoryRequestGeneration||accountGeneration!==beansAccountGeneration||conversationGeneration!==beansConversationGeneration||error?.name==="AbortError") return;
      chatDrawerHistoryStatus.textContent=error?.message||"That conversation could not be opened.";
    }
  };

  const renderChatDrawerHistory=async()=>{
    const requestGeneration=++drawerHistoryRequestGeneration;
    const accountGeneration=beansAccountGeneration;
    chatDrawerHistoryList.replaceChildren();
    const identity=await getSignedInNblIdentity();
    if(requestGeneration!==drawerHistoryRequestGeneration||accountGeneration!==beansAccountGeneration) return;
    if(!identity){
      chatDrawerHistoryStatus.textContent="Sign in to see saved conversations.";
      return;
    }
    chatDrawerHistoryStatus.textContent="Loading saved conversations…";
    try{
      const response=await fetch(`${NBL_ACCOUNT_STORE_API}?action=conversations`,{
        headers:{Accept:"application/json",Authorization:`Bearer ${identity.token}`},
        cache:"no-store"
      });
      const payload=await response.json().catch(()=>({}));
      if(!response.ok) throw new Error(payload?.message||"Saved conversations could not be loaded.");
      if(requestGeneration!==drawerHistoryRequestGeneration||accountGeneration!==beansAccountGeneration||currentClerkUserId()!==identity.userId) return;
      const conversations=Array.isArray(payload?.conversations)?payload.conversations.slice(0,8):[];
      if(!conversations.length){
        chatDrawerHistoryStatus.textContent="No saved Beans conversations yet.";
        return;
      }
      chatDrawerHistoryStatus.textContent="";
      for(const item of conversations){
        const button=document.createElement("button");
        button.type="button";
        button.className="nbl-chat-drawer-history-item";
        const title=document.createElement("strong");
        title.textContent=String(item?.title||"Beans conversation").slice(0,90);
        const when=document.createElement("small");
        const stamp=Date.parse(item?.updated_at||"");
        when.textContent=Number.isFinite(stamp)?new Date(stamp).toLocaleString():"Saved conversation";
        button.append(title,when);
        button.addEventListener("click",()=>{void loadDrawerConversation(item.id)});
        chatDrawerHistoryList.appendChild(button);
      }
    }catch(error){
      if(requestGeneration!==drawerHistoryRequestGeneration||accountGeneration!==beansAccountGeneration) return;
      chatDrawerHistoryStatus.textContent=error?.message||"Saved conversations could not be loaded.";
    }
  };

  const updateChatDrawerAccountAction=async()=>{
    try{
      const clerk=await getNblClerk();
      chatDrawerAccountAction.textContent=clerk?.isSignedIn?"Sign out":"Sign in";
    }catch{
      chatDrawerAccountAction.textContent="Sign in";
    }
  };

  let drawerMirrorGeneration=0;
  const refreshDrawerMirror=async()=>{
    if(!chatDrawerMirror) return;
    const generation=++drawerMirrorGeneration;
    // Fail closed while checking: never show it on a stale or privileged-only meter.
    chatDrawerMirror.hidden=true;
    try{
      const result=await requestNblMeter();
      if(generation!==drawerMirrorGeneration) return;
      chatDrawerMirror.hidden=!(result?.signInRequired===false&&result?.meter?.founder===true);
    }catch{
      if(generation===drawerMirrorGeneration) chatDrawerMirror.hidden=true;
    }
  };

  // Permanent desktop sidebar: visible and interactive, never a CSS-shown [hidden] node.
  const desktopBeansMenu=window.matchMedia("(min-width:1200px)");
  const syncDesktopDrawer=()=>{
    if(chatDrawerCloseTimer){
      clearTimeout(chatDrawerCloseTimer);
      chatDrawerCloseTimer=null;
    }
    if(desktopBeansMenu.matches){
      const open=chatDrawer.classList.contains("is-open");
      chatDrawer.hidden=!open;
      chatDrawer.inert=!open;
      chatDrawerShade.hidden=true;
      chatDrawerToggle.setAttribute("aria-expanded",String(open));
      chatDrawerToggle.setAttribute("aria-label",open?"Hide Beans sidebar":"Open Beans menu");
      beansPanel.classList.toggle("nbl-desktop-drawer-open",open);
      if(open&&!beansPanel.hidden){
        void updateChatDrawerAccountAction();
        void renderChatDrawerHistory();
        void refreshDrawerMirror();
      }
    }else if(!chatDrawer.classList.contains("is-open")){
      chatDrawer.hidden=true;
      chatDrawer.inert=true;
      chatDrawerShade.hidden=true;
    }
  };
  desktopBeansMenu.addEventListener("change",()=>{
    chatDrawer.classList.remove("is-open");
    beansPanel.classList.remove("nbl-desktop-drawer-open");
    chatDrawerToggle.setAttribute("aria-expanded","false");
    syncDesktopDrawer();
  });
  syncDesktopDrawer();

  const setChatDrawerOpen=open=>{
    if(desktopBeansMenu.matches){
      chatDrawer.classList.toggle("is-open",open);
      syncDesktopDrawer();
      if(!open)chatDrawerToggle.focus({preventScroll:true});
      return;
    }
    if(chatDrawerCloseTimer){
      clearTimeout(chatDrawerCloseTimer);
      chatDrawerCloseTimer=null;
    }
    if(open){
      chatDrawerOpener=chatDrawerToggle;
      chatDrawer.hidden=false;
      chatDrawerShade.hidden=false;
      chatDrawer.inert=false;
      chatDrawerToggle.setAttribute("aria-expanded","true");
      requestAnimationFrame(()=>chatDrawer.classList.add("is-open"));
      void Promise.all([renderChatDrawerHistory(),updateChatDrawerAccountAction(),refreshDrawerMirror()]);
      window.setTimeout(()=>{
        if(!chatDrawer.hidden&&chatDrawer.classList.contains("is-open")) chatDrawer.querySelector("[data-nbl-chat-drawer-close]")?.focus();
      },20);
      return;
    }
    if(chatDrawer.hidden&&chatDrawerCloseTimer===null) return;
    chatDrawer.classList.remove("is-open");
    chatDrawerToggle.setAttribute("aria-expanded","false");
    chatDrawer.inert=true;
    (chatDrawerOpener?.isConnected?chatDrawerOpener:chatDrawerToggle).focus();
    chatDrawerCloseTimer=setTimeout(()=>{
      chatDrawer.hidden=true;
      chatDrawerShade.hidden=true;
      chatDrawerCloseTimer=null;
    },180);
  };

  chatDrawer.addEventListener("keydown",event=>{
    if(event.key!=="Tab"||desktopBeansMenu.matches) return;
    const focusable=[...chatDrawer.querySelectorAll('button:not([disabled]),a[href]')].filter(element=>!element.closest("[hidden]"));
    if(!focusable.length){
      event.preventDefault();
      chatDrawer.focus();
      return;
    }
    const first=focusable[0];
    const last=focusable[focusable.length-1];
    if(event.shiftKey&&(document.activeElement===first||!chatDrawer.contains(document.activeElement))){
      event.preventDefault();
      last.focus();
    }else if(!event.shiftKey&&(document.activeElement===last||!chatDrawer.contains(document.activeElement))){
      event.preventDefault();
      first.focus();
    }
  });

  const appendPlusMessage=(role,content)=>{
    const wrap=document.createElement("div");
    wrap.className=`nbl-beans-message ${role==="assistant"?"is-beans":"is-user"}`;
    const who=document.createElement("strong");
    who.textContent=role==="assistant"?"Professor Grey™":"You";
    const p=document.createElement("p");
    p.textContent=content;
    wrap.append(who,p);
    plusLog.appendChild(wrap);
    plusLog.scrollTop=plusLog.scrollHeight;
  };

  const appendPlusSources=sources=>{
    const list=Array.isArray(sources)?sources.filter(Boolean).slice(0,8):[];
    if(!list.length) return;
    const box=document.createElement("div");
    box.className="nbl-plus-sources";
    const label=document.createElement("strong");
    label.textContent="Sources";
    box.appendChild(label);
    for(const item of list){
      const title=String(item?.title||"NBL Unreasonable Doubts").slice(0,160);
      const course=String(item?.courseCode||"").slice(0,30);
      const page=Number.isFinite(Number(item?.page))?` · p. ${Number(item.page)}`:"";
      const sourceName=String(item?.sourceName||"").slice(0,80);
      const suffix=`${course?` · ${course}`:""}${sourceName&&!course?` · ${sourceName}`:""}${page}`;
      const url=typeof item?.url==="string"&&/^https?:\/\//i.test(item.url)?item.url:"";
      if(url){
        const link=document.createElement("a");
        link.href=url;
        link.target="_blank";
        link.rel="noopener noreferrer";
        link.textContent=`${title}${suffix}`;
        box.appendChild(link);
      }else{
        const line=document.createElement("span");
        line.textContent=`${title}${suffix}`;
        box.appendChild(line);
      }
    }
    plusLog.appendChild(box);
    plusLog.scrollTop=plusLog.scrollHeight;
  };

  const showPlusLocked=(message,{signedOut=false}={})=>{
    plusAllowed=false;
    plusLive.hidden=true;
    plusAccess.hidden=false;
    plusAccessCopy.textContent=message;
    plusSignIn.hidden=!signedOut;
    clearPlusTranscript();
  };

  const showPlusReady=()=>{
    plusAllowed=true;
    plusAccess.hidden=true;
    plusLive.hidden=false;
    plusStatus.textContent=`Professor Grey™ is ready · ${plusCourse.value}`;
  };

  const refreshPlusAccess=async({force=false}={})=>{
    if(!force&&plusAccessLoadingFor===currentClerkUserId()) return;
    const accessRequestGeneration=++plusAccessRequestGeneration;
    const accountGeneration=beansAccountGeneration;
    const identity=await getSignedInNblIdentity();
    if(accessRequestGeneration!==plusAccessRequestGeneration||accountGeneration!==beansAccountGeneration) return;
    if(!identity){
      plusAccessCheckedFor=null;
      plusAccessLoadingFor=null;
      showPlusLocked("Sign in with your NBL account to check NBL Unreasonable Doubts access.",{signedOut:true});
      return;
    }
    if(currentClerkUserId()!==identity.userId) return;
    if(!force&&plusAccessCheckedFor===identity.userId){
      if(plusAllowed) showPlusReady();
      return;
    }
    if(plusAccessLoadingFor===identity.userId) return;
    plusAccessLoadingFor=identity.userId;
    plusSignIn.hidden=true;
    plusAccess.hidden=false;
    plusLive.hidden=true;
    plusAccessCopy.textContent="Checking NBL Unreasonable Doubts access…";
    try{
      const response=await fetch(NBL_CHAT_PLUS_API,{
        method:"POST",
        headers:{Accept:"application/json","Content-Type":"application/json",Authorization:`Bearer ${identity.token}`},
        body:JSON.stringify({action:"status"}),
        cache:"no-store"
      });
      const payload=await response.json().catch(()=>({}));
      if(accessRequestGeneration!==plusAccessRequestGeneration||accountGeneration!==beansAccountGeneration||currentClerkUserId()!==identity.userId) return;
      if(response.status===401){
        plusAccessCheckedFor=null;
        return showPlusLocked("Your NBL session needs to be refreshed. Sign in again to check Learning access.",{signedOut:true});
      }
      if(!response.ok) throw new Error("NBL Unreasonable Doubts access could not be checked right now.");
      plusAccessCheckedFor=identity.userId;
      if(payload?.university?.allowed===true) showPlusReady();
      else showPlusLocked("Professor Grey™ requires active NBL Unreasonable Doubts enrollment for this account.");
    }catch(error){
      if(accessRequestGeneration!==plusAccessRequestGeneration||accountGeneration!==beansAccountGeneration||currentClerkUserId()!==identity.userId) return;
      plusAccessCheckedFor=null;
      showPlusLocked(error?.message||"NBL Unreasonable Doubts access could not be checked right now.");
    }finally{
      if(accessRequestGeneration===plusAccessRequestGeneration&&plusAccessLoadingFor===identity.userId) plusAccessLoadingFor=null;
    }
  };

  const setChatMode=(mode,{focusInput=true}={})=>{
    activeChatMode=mode==="plus"?"plus":"beans";
    const isPlus=activeChatMode==="plus";
    regularBeansShell.hidden=isPlus;
    plusShell.hidden=!isPlus;
    for(const button of modeButtons){
      const selected=button.dataset.nblChatMode===activeChatMode;
      button.classList.toggle("is-active",selected);
      button.setAttribute("aria-selected",selected?"true":"false");
      button.tabIndex=selected?0:-1;
    }
    if(isPlus){
      void refreshPlusAccess();
      if(focusInput) window.setTimeout(()=>{ if(plusAllowed) plusInput.focus(); else if(!plusSignIn.hidden) plusSignIn.focus(); else plusAccess.focus(); },20);
    }else{
      void loadSignedInBeansHistory();
      if(focusInput) window.setTimeout(()=>beansInput.focus(),20);
    }
  };

  const closeBeans=({fromPopState=false}={})=>{
    closeLocalNavigation();
    stopBeansSpeech();voiceSettings.hidden=true;
    if(!stillTools.hidden)setStillVisualTools(false);
    setNblQuickMenu(false);
    setBeansToolMenu(false); // Reopening Beans must NEVER leave quick actions visible.
    const shouldConsumeHistory=!fromPopState&&Boolean(chatHistoryEntry)&&window.history.state?.nblChatOverlay===chatHistoryEntry;
    setChatDrawerOpen(false);
    setModalIsolation(beansPanel,false);
    beansPanel.hidden=true;
    if(beansDisclaimerTimer!==null){window.clearTimeout(beansDisclaimerTimer);beansDisclaimerTimer=null;}
    document.body.classList.remove("nbl-beans-open");
    beansToggle.setAttribute("aria-expanded","false");
    beansToggle.focus();
    chatHistoryEntry=null;
    if(shouldConsumeHistory) window.history.back();
  };

  const openBeans=()=>{
    if(!beansPanel.hidden) return;
    setOpen(false);
    if(!searchPanel.hidden) closeSearch();
    chatHistoryEntry=`nbl-chat-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    window.history.pushState({...window.history.state,nblChatOverlay:chatHistoryEntry},"",location.href);
    beansPanel.hidden=false;
    syncDesktopDrawer();
    beansAuthNote.hidden=Boolean(currentClerkUserId());
    beansDisclaimer.hidden=false;
    if(beansDisclaimerTimer!==null) window.clearTimeout(beansDisclaimerTimer);
    beansDisclaimerTimer=window.setTimeout(()=>{
      beansDisclaimer.hidden=true;
      beansDisclaimerTimer=null;
      const intro="Free Beans: 20 replies in your first seven days. No card required.";
      if(beansStatus.textContent===intro) beansStatus.textContent="";
    },2000);
    setModalIsolation(beansPanel,true);
    document.body.classList.add("nbl-beans-open");
    beansToggle.setAttribute("aria-expanded","true");
    if(activeChatMode==="plus") void refreshPlusAccess({force:true});
    else void loadSignedInBeansHistory();
    window.setTimeout(()=>{
      if(activeChatMode==="plus"&&plusAllowed) plusInput.focus();
      else if(activeChatMode==="plus"&&!plusSignIn.hidden) plusSignIn.focus();
      else if(activeChatMode==="plus") plusAccess.focus();
      else if(activeChatMode==="beans") beansInput.focus();
    },20);
  };

  beansForm.addEventListener("submit",async event=>{
    stopBeansSpeech();
    event.preventDefault();
    const text=beansInput.value.trim();
    if(!text||beansSubmit.disabled) return;

    // Navigation is a free local utility, not a metered AI chat request.
    if(beansToolMode==="auto"&&!beansAttachments.length&&/^(?:(?:hey[, ]+)?beans[, ]+)?(?:please\s+)?(?:take me\b|navigate\b|directions\b|how (?:do|can) i get\b|find\b|show (?:me )?(?:traffic|live traffic|directions)\b|drive\b|walk\b|bike\b)/i.test(text)){
      const navAccountGeneration=beansAccountGeneration,navConversationGeneration=beansConversationGeneration;
      setBeansBusy(true);
      try{
        const nav=await import("/nbl-navigation-assistant.mjs?v=20261124");
        if(beansPanel.hidden||navAccountGeneration!==beansAccountGeneration||navConversationGeneration!==beansConversationGeneration)return;
        const intent=nav.parseNavigationIntent(text);
        if(intent){
          if(beansInput.value.trim()!==text)return;
          beansInput.value="";beansInput.style.height="";
          appendBeansMessage("user",text);
          nav.mountNavigation(beansLog,intent,{getToken:getNblBeansAuthToken,getIdentity:currentClerkUserId});
          beansStatus.textContent="Free navigation · not saved to chat history or charged to your Bag.";
          return;
        }
      }catch{if(!/^find\b/i.test(text)){beansStatus.textContent="Navigation tool unavailable. Try the + menu or retry.";return;}}
      finally{setBeansBusy(false);}
    }
    // Free chat requires a real Clerk account. Lock submission before the first await.
    setBeansBusy(true);
    let preflightToken=null;
    try{preflightToken=await getNblBeansAuthToken();}catch{}
    if(!preflightToken&&currentClerkUserId()){
      try{preflightToken=await nblClerk.session?.getToken({skipCache:true})}catch{}
      if(!preflightToken){
        beansStatus.textContent="Your NBL account is signed in, but its secure session is still connecting. Please retry.";
        setBeansBusy(false);
        return;
      }
    }
    if(!preflightToken){
      beansAuthNote.hidden=false;
      beansStatus.textContent="Create a free NBL account or sign in to chat with Beans. Your unsent message stays here.";
      beansSignInLink.focus();
      setBeansBusy(false);
      return;
    }
    beansAuthNote.hidden=true;

    const preflightAccountGeneration=beansAccountGeneration;
    const preflightConversationGeneration=beansConversationGeneration;
    const preflightUserId=currentClerkUserId();
    setBeansBusy(true);
    beansStatus.textContent="Beans is getting ready…";

    // The Mirror exchange is ephemeral: never gate it on saved history,
    // and never let a pending restore replaceChildren() over its reply.
    const isMirror=text==="Look in the Mirror. Tell me what's wrong with you.";
    if(isMirror){
      invalidateBeansHistoryLoad();
    }else{
      // Await the restore, but bounded: on timeout invalidate it so a late
      // response is discarded by the generation check instead of wiping
      // the message being sent, then proceed with the send. If an earlier
      // restore is already in flight, loadSignedInBeansHistory() returns
      // early, so also wait (within the same bound) for it to finish.
      let historyTimer=null;
      const historyDeadline=Date.now()+4000;
      const historyTimedOut=await Promise.race([
        (async()=>{
          try{await loadSignedInBeansHistory();}catch{}
          while(beansHistoryLoadingFor&&Date.now()<historyDeadline){
            await new Promise(resolve=>window.setTimeout(resolve,50));
          }
          return Boolean(beansHistoryLoadingFor);
        })(),
        new Promise(resolve=>{historyTimer=window.setTimeout(()=>resolve(true),4000);})
      ]);
      window.clearTimeout(historyTimer);
      if(historyTimedOut) invalidateBeansHistoryLoad();
    }
    if(preflightAccountGeneration!==beansAccountGeneration||preflightConversationGeneration!==beansConversationGeneration||currentClerkUserId()!==preflightUserId){
      setBeansBusy(false);
      beansStatus.textContent="Your account or conversation changed before sending. Your message is still here — send again.";
      return;
    }

    const accountGeneration=beansAccountGeneration;
    const conversationGeneration=beansConversationGeneration;
    const requestedUserId=currentClerkUserId();
    const controller=new AbortController();
    activeBeansChatController?.abort();
    activeBeansChatController=controller;
    beansInput.value="";
    beansInput.style.height="";
    const submittedAttachments=beansAttachments.slice();
    const submittedTool=beansToolMode;
    const userMessageEl=appendBeansMessage("user",text);
    beansHistory.push({role:"user",content:text});
    beansStatus.textContent="Beans is thinking…";

    try{
      const headers={
        Accept:"application/json",
        "Content-Type":"application/json"
      };
      // A temporary Clerk token refresh failure is NOT a sign-out. Do not
      // silently send a signed-in person's message as an anonymous guest:
      // that drops their history, account entitlement, and request identity.
      let accountToken=await getNblBeansAuthToken();
      if(!accountToken&&nblClerk?.isSignedIn){
        try{accountToken=await nblClerk.session?.getToken({skipCache:true})}catch{}
        if(typeof accountToken!=="string"||!accountToken.trim()){
          throw new Error("Your NBL account is still signed in, but its secure session could not refresh. Retry in a moment or sign out and sign in again.");
        }
      }
      if(currentClerkUserId()!==requestedUserId) throw new Error("Your NBL account changed while Beans was preparing the reply. Please send again.");
      if(accountToken) headers.Authorization=`Bearer ${String(accountToken).trim()}`;
      const requestId=(globalThis.crypto?.randomUUID?.()||`web-${Date.now()}-${Math.random().toString(36).slice(2)}`);
      const requestBody={action:"chat",mode:"beans",clientChannel:"website",requestId,conversationId:beansConversationId,timeZone:(Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC"),messages:beansHistory.slice(-12),privateResponseProtocol:"ephemeral-v1",toolMode:beansToolMode,intelligenceMode,attachments:submittedAttachments.map(({name,mime,data})=>({name,mime,data}))};
      const endpoint=NBL_BEANS_WEB_API;
      const response=await fetch(endpoint,{
        method:"POST",
        headers,
        body:JSON.stringify(requestBody),
        signal:controller.signal,
        cache:"no-store"
      });
      const payload=await response.json().catch(()=>({}));
      if(accountGeneration!==beansAccountGeneration||conversationGeneration!==beansConversationGeneration||currentClerkUserId()!==requestedUserId) return;
      if(!response.ok) throw new Error(payload.message||"Beans could not answer just now.");
      const reply=String(payload.message||payload.reply||"").trim();
      if(!reply) throw new Error("Beans returned no text.");
      const ephemeral=payload?.ephemeral===true;
      if(ephemeral){
        // The reply can be displayed, but this private exchange must not be
        // resent in ordinary chat context, account history or voice synthesis.
        const last=beansHistory.at(-1);
        if(last?.role==="user"&&last?.content===text) beansHistory.pop();
      }else{
        if(payload?.conversationId) beansConversationId=String(payload.conversationId);
        beansHistory.push({role:"assistant",content:reply});
      }
      appendBeansMessage("assistant",reply,String(payload?.speaker||"Beans"),payload?.actions,ephemeral);
      window.NBLInfinitySound?.play("beans");
      appendBeansSources(payload?.sources);
      appendBeansFileSources(payload?.fileSources);
      appendBeansImages(payload?.generatedImages);
      appendBeansArtifacts(payload?.artifacts);
      const used=Array.isArray(payload?.toolsUsed)?payload.toolsUsed:[];
      beansStatus.textContent=ephemeral?"Private reply · not saved.":payload?.speaker==="Professor Grey™"
        ?"Professor Grey™ answered through the Virgo System™."
        :used.includes("nbl_services")
          ?(payload?.serviceVerified===true?"Beans checked the NBL service.":"Open the NBL service from Beans' reply.")
        :payload?.webSearchUsed
          ?"Beans checked the live web."
          :used.includes("artifact")
          ?"Beans created a downloadable file."
          :used.includes("code")
          ?"Beans used the code/data tool."
          :used.includes("image")
            ?"Beans created an image."
            :used.includes("file")&&Array.isArray(payload?.fileSources)&&payload.fileSources.length
              ?"Beans searched your saved knowledge."
              :payload?.authenticated
                ?(payload?.username?`Saved to ${payload.username}'s NBL account.`:"Saved to your NBL account.")
                :"Beans replied.";
      // Model selection is advisory. Surface the server-verified downgrade without hiding the existing status or privacy state.
      const preferenceNotice=payload?.intelligencePreference&&payload.intelligencePreference.notice;
      if(!ephemeral&&typeof preferenceNotice==="string"&&preferenceNotice.trim()){
        beansStatus.textContent+=" "+preferenceNotice.trim().slice(0,240);
      }
      if(!ephemeral){
        if(beansVoiceMode&&!beansSpeechMuted) void speakBeansReply(reply,{automatic:true});
      }
      clearBeansTools();
    }catch(error){
      if(accountGeneration!==beansAccountGeneration||conversationGeneration!==beansConversationGeneration||currentClerkUserId()!==requestedUserId||error?.name==="AbortError") return;
      const last=beansHistory.at(-1);
      if(last?.role==="user"&&last?.content===text) beansHistory.pop();
      const message=error?.message||"Beans could not answer just now.";
      // Rejected requests stay visible as failures, not as completed history or auto-filled drafts.
      if(userMessageEl){
        userMessageEl.dataset.nblFailedSend="true";
        const note=document.createElement("p");note.textContent="Not sent successfully: "+message;
        note.setAttribute("role","status");userMessageEl.append(note);
        const retry=document.createElement("button");retry.type="button";retry.textContent="Edit / retry";
        retry.addEventListener("click",()=>{
          if(beansSubmit.disabled||beansInput.value.trim()||beansAttachments.length){
            beansStatus.textContent="Finish or clear your current draft before retrying.";return;
          }
          beansInput.value=text;beansAttachments=submittedAttachments.slice();beansToolMode=submittedTool;
          renderBeansToolState();resizeBeansComposer();userMessageEl.remove();beansInput.focus();
          beansStatus.textContent="Draft restored. Send when ready.";
        });
        userMessageEl.append(retry);
      }
      if(beansAttachments.length===submittedAttachments.length&&beansAttachments.every((item,i)=>item===submittedAttachments[i])){
        beansAttachments=[];renderBeansToolState();
      }
      beansStatus.textContent=message+" Use Edit / retry on the failed message when ready.";
    }finally{
      if(activeBeansChatController===controller) activeBeansChatController=null;
      setBeansBusy(false);
      beansInput.focus();
    }
  });

  beansStop.addEventListener("click",()=>cancelActiveBeansChat({announce:true}));

  const resizeBeansComposer=()=>{
    beansInput.style.height="auto";
    beansInput.style.height=`${Math.min(180,Math.max(54,beansInput.scrollHeight))}px`;
  };
  beansInput.addEventListener("input",resizeBeansComposer);

  beansInput.addEventListener("keydown",event=>{
    if(event.key!=="Enter"||event.shiftKey||event.isComposing) return;
    event.preventDefault();
    if(beansSubmit.disabled){
      beansStatus.textContent="Beans is still working on the last message. You can keep typing while it finishes.";
      return;
    }
    beansForm.requestSubmit(beansSubmit);
  });

  beansToolsToggle.addEventListener("click",()=>setBeansToolMenu(beansToolsMenu.hidden));
  beansToolReset.addEventListener("click",clearBeansTools);
  beansFileInput.addEventListener("change",async()=>{
    try{await addBeansFiles(beansFileInput.files);}catch(error){beansStatus.textContent=error?.message||"That upload could not be added.";}
  });
  stillCameraInput.addEventListener("change",async()=>{
    const chosen=stillCameraInput.files;
    try{if(chosen?.length)await addBeansFiles(chosen);}catch(error){beansStatus.textContent=error?.message||"Still could not attach the photo.";}
    finally{stillCameraInput.value="";}
  });
  beansKnowledgeFileInput.addEventListener("change",async()=>{
    const file=beansKnowledgeFileInput.files?.[0]||null;
    beansKnowledgeFileInput.value="";
    try{await uploadBeansKnowledgeFile(file);}catch(error){beansStatus.textContent=error?.message||"That file could not be saved to Beans knowledge.";}
  });
  beansMic.addEventListener("click",startBeansDictation);
  beansToolsMenu.addEventListener("click",async event=>{
    const button=event.target.closest("[data-nbl-tool]");
    if(!button) return;
    const tool=button.dataset.nblTool;
    if(tool==="navigation"){
      setBeansToolMenu(false);
      try{const nav=await import("/nbl-navigation-assistant.mjs?v=20261124");nav.mountNavigation(beansLog,{destination:"",origin:"",mode:"driving"},{getToken:getNblBeansAuthToken,getIdentity:currentClerkUserId});}catch{beansStatus.textContent="Navigation is unavailable. Open the local route planner at /navigation.html.";}
      return;
    }
    if(tool==="pdf-local"){
      setBeansToolMenu(false);
      try{
        if(!window.NblDevicePdf){
          await new Promise((resolve,reject)=>{
            const tag=document.createElement("script");
            tag.src="/nbl-device-pdf.js?v=20261106";
            tag.onload=resolve;
            tag.onerror=()=>reject(new Error("NBL PDF Reader script could not load."));
            document.head.appendChild(tag);
          });
        }
        if(!window.NblDevicePdf)throw new Error("Local reader unavailable.");
        window.NblDevicePdf.open({onAttach:async selectedPdf=>{await addBeansFiles([selectedPdf]);}});
      }catch(error){beansStatus.textContent=error?.message||"NBL PDF Reader could not open.";}
      return;
    }
    if(tool==="still-camera"){
      setBeansToolMenu(false);
      stillCameraInput.click();
      return;
    }
    if(tool!=="still-canva"&&!stillTools.hidden)setStillVisualTools(false);
    if(tool==="still-canva"){
      setBeansToolMenu(false);
      setStillVisualTools(true); // The existing server checks NBL identity, provider access and consent.
      return;
    }
    if(tool==="attach"){
      setBeansToolMenu(false);
      beansFileInput.click();
      return;
    }
    if(tool==="knowledge-upload"){
      setBeansToolMenu(false);
      beansKnowledgeFileInput.click();
      return;
    }
    if(tool==="knowledge"){
      setBeansToolMenu(false);
      try{
        const state=await loadBeansKnowledge();
        if(!Number(state?.fileCount||0)){
          beansStatus.textContent="Save a file for Beans first.";
          return;
        }
        beansToolMode="knowledge";
        renderBeansToolState();
        beansStatus.textContent="Ask about your saved files.";
        beansInput.focus();
      }catch(error){beansStatus.textContent=error?.message||"Saved knowledge is temporarily unavailable.";}
      return;
    }
    if(tool==="voice-settings"){
      setBeansToolMenu(false);voiceSettings.hidden=false;voiceChoice.focus();return;
    }
    if(tool==="voice-mode"){
      setBeansToolMenu(false);
      if(!(await plusVoiceEligible())){
        beansStatus.textContent="Voice mode needs an eligible membership. The mic still works for dictation.";
        return;
      }
      beansVoiceMode=!beansVoiceMode;
      if(!beansVoiceMode)stopBeansSpeech();
      syncSpeechMute();
      beansStatus.textContent=beansVoiceMode
        ?"Voice mode is on. Tap the mic to talk."
        :"Voice mode is off.";
      return;
    }
    if(["web","code","artifact","image"].includes(tool)){
      beansToolMode=tool;
      setBeansToolMenu(false);
      renderBeansToolState();
      beansStatus.textContent=""; // The removable tool chip already shows the selection.
      beansInput.focus();
    }
  });
  plusForm.addEventListener("submit",async event=>{
    event.preventDefault();
    const text=plusInput.value.trim();
    if(!text||!plusAllowed) return;
    const teachingTool=plusTeachingTool?.value||"";
    const accountGeneration=beansAccountGeneration;
    const accessRequestGeneration=plusAccessRequestGeneration;
    const requestedUserId=currentClerkUserId();
    const identity=await getSignedInNblIdentity();
    if(!identity||accountGeneration!==beansAccountGeneration||accessRequestGeneration!==plusAccessRequestGeneration||!plusAllowed||identity.userId!==requestedUserId){
      if(accountGeneration===beansAccountGeneration&&!identity) showPlusLocked("Sign in with your NBL account to use NBL Unreasonable Doubts.",{signedOut:true});
      return;
    }
    if(currentClerkUserId()!==identity.userId){
      showPlusLocked("Sign in with your NBL account to use NBL Unreasonable Doubts.",{signedOut:true});
      return;
    }
    plusInput.value="";
    appendPlusMessage("user",text);
    plusHistory.push({role:"user",content:text});
    beansHistory.push({role:"user",content:text});
    plusSubmit.disabled=true;
    plusInput.disabled=true;
    plusCourse.disabled=true;
    if(plusTeachingTool) plusTeachingTool.disabled=true;
    plusStatus.textContent="Professor Grey™ is teaching…";
    try{
      const response=await fetch(NBL_CHAT_PLUS_API,{
        method:"POST",
        headers:{Accept:"application/json","Content-Type":"application/json",Authorization:`Bearer ${identity.token}`},
        body:JSON.stringify({action:"chat",mode:"guided_learning",teachingTool,conversationId:beansConversationId,courseCode:plusCourse.value,messages:beansHistory.slice(-12)})
      });
      const payload=await response.json().catch(()=>({}));
      if(accountGeneration!==beansAccountGeneration||accessRequestGeneration!==plusAccessRequestGeneration||!plusAllowed||currentClerkUserId()!==identity.userId) return;
      if(response.status===401||response.status===403){
        plusAccessCheckedFor=null;
        showPlusLocked(response.status===401?"Your NBL session needs to be refreshed.":"Guided Learning requires active course enrollment and Grey access for this account.",{signedOut:response.status===401});
        return;
      }
      if(!response.ok) throw new Error(payload.message||"Professor Grey™ could not answer just now.");
      const reply=String(payload.message||"").trim();
      if(!reply) throw new Error("Professor Grey™ returned no answer.");
      if(payload?.conversationId) beansConversationId=String(payload.conversationId);
      plusHistory.push({role:"assistant",content:reply});
      beansHistory.push({role:"assistant",content:reply});
      appendPlusMessage("assistant",reply);
      window.NBLInfinitySound?.play("university");
      appendPlusSources(payload?.sources);
      plusStatus.textContent=`Professor Grey™ · ${plusCourse.value}${payload?.teachingTool?.label?" · "+payload.teachingTool.label:""}`;
    }catch(error){
      if(accountGeneration!==beansAccountGeneration||accessRequestGeneration!==plusAccessRequestGeneration||currentClerkUserId()!==identity.userId) return;
      const message=error?.message||"Professor Grey™ could not answer just now.";
      appendPlusMessage("assistant",message);
      plusStatus.textContent=message;
    }finally{
      plusSubmit.disabled=false;
      plusInput.disabled=false;
      plusCourse.disabled=false;
      if(plusTeachingTool) plusTeachingTool.disabled=false;
      if(plusAllowed) plusInput.focus();
    }
  });

  plusPdfForm?.addEventListener("submit",async event=>{
    event.preventDefault();
    if(!plusAllowed) return;
    const file=plusPdfFile?.files?.[0]||null;
    if(!file){
      plusPdfStatus.textContent="Choose a PDF first.";
      return;
    }
    if(file.type&&file.type!=="application/pdf"){
      plusPdfStatus.textContent="TEST only accepts PDF coursework here.";
      return;
    }
    if(file.size>4*1024*1024){
      plusPdfStatus.textContent="Learning PDF submissions are limited to 4 MB.";
      return;
    }
    const accountGeneration=beansAccountGeneration;
    const accessRequestGeneration=plusAccessRequestGeneration;
    const requestedUserId=currentClerkUserId();
    const identity=await getSignedInNblIdentity();
    if(!identity||accountGeneration!==beansAccountGeneration||accessRequestGeneration!==plusAccessRequestGeneration||!plusAllowed||identity.userId!==requestedUserId){
      if(accountGeneration===beansAccountGeneration&&!identity) showPlusLocked("Sign in with your NBL account to use NBL Unreasonable Doubts.",{signedOut:true});
      return;
    }
    plusPdfSubmit.disabled=true;
    plusPdfFile.disabled=true;
    plusPdfType.disabled=true;
    plusPdfStatus.textContent="TEST is reading your PDF…";
    try{
      const item=await fileToBeansAttachment(file);
      const response=await fetch(NBL_CHAT_PLUS_API,{
        method:"POST",
        headers:{Accept:"application/json","Content-Type":"application/json",Authorization:`Bearer ${identity.token}`},
        body:JSON.stringify({
          action:"university_submit_pdf",
          courseCode:plusCourse.value,
          submissionType:plusPdfType.value,
          title:file.name,
          clientSubmissionKey:(globalThis.crypto?.randomUUID?.()||`pdf-${Date.now()}-${Math.random().toString(36).slice(2)}`),
          file:{name:item.name,mime:"application/pdf",data:item.data}
        }),
        cache:"no-store"
      });
      const payload=await response.json().catch(()=>({}));
      if(accountGeneration!==beansAccountGeneration||accessRequestGeneration!==plusAccessRequestGeneration||currentClerkUserId()!==identity.userId) return;
      if(response.status===401){
        plusAccessCheckedFor=null;
        showPlusLocked("Your NBL session needs to be refreshed.",{signedOut:true});
        return;
      }
      if(!response.ok) throw new Error(payload?.message||"TEST could not accept that PDF.");
      const submission=payload?.submission||{};
      const attachment=submission?.attachment||{};
      const feedback=String(submission?.safe_feedback||attachment?.note||"TEST read the PDF and added the student work to your Registrar record.");
      const warnings=Array.isArray(attachment?.warnings)?attachment.warnings.filter(Boolean).slice(0,4):[];
      plusPdfStatus.textContent=warnings.length?`${feedback} ${warnings.join(" ")}`:feedback;
      plusPdfFile.value="";
    }catch(error){
      if(accountGeneration!==beansAccountGeneration||accessRequestGeneration!==plusAccessRequestGeneration||currentClerkUserId()!==identity.userId) return;
      plusPdfStatus.textContent=error?.message||"TEST could not accept that PDF.";
    }finally{
      plusPdfSubmit.disabled=false;
      plusPdfFile.disabled=false;
      plusPdfType.disabled=false;
    }
  });

  plusCourse.addEventListener("change",()=>{
    plusHistory.length=0;
    plusHistory.push({role:"assistant",content:"Choose your course and ask me about the lesson."});
    plusLog.replaceChildren();
    appendPlusMessage("assistant","Choose your course and ask me about the lesson.");
    plusStatus.textContent=`Professor Grey™ is ready · ${plusCourse.value}`;
  });

  plusSignIn.addEventListener("click",()=>{
    location.href=accountPortalUrl("/sign-in");
  });

  chatDrawerToggle.addEventListener("click",()=>{
    const opening=!chatDrawer.classList.contains("is-open");
    if(opening)setBeansToolMenu(false);
    setChatDrawerOpen(opening);
  });
  chatDrawerClose.addEventListener("click",()=>setChatDrawerOpen(false));
  chatDrawerShade.addEventListener("click",()=>setChatDrawerOpen(false));
  chatDrawerNew.addEventListener("click",async()=>{
    setChatDrawerOpen(false);
    await startNewBeansConversation();
  });
  chatDrawerMirror?.addEventListener("click",()=>{
    if(chatDrawerMirror.hidden) return;
    if(beansSubmit.disabled){
      beansStatus.textContent="Beans is still working on the last message. Try the Mirror again when it finishes.";
      return;
    }
    setChatDrawerOpen(false);
    clearBeansTools();
    beansInput.value="Look in the Mirror. Tell me what's wrong with you.";
    resizeBeansComposer();
    beansForm.requestSubmit();
  });
  chatDrawerGrey?.addEventListener("click",()=>{
    setChatDrawerOpen(false);
    location.href="/university.html";
  });
  chatDrawerPlans.addEventListener("click",()=>{
    chatDrawerPlanCard.hidden=!chatDrawerPlanCard.hidden;
    chatDrawerPlans.setAttribute("aria-expanded",chatDrawerPlanCard.hidden?"false":"true");
  });

  const runBillingAction=async({plan=null,portal=false}={})=>{
    if(!portal&&["nbl_basic","nbl_plus","founders_deluxe"].includes(plan)){
      const label={nbl_basic:"NBL Basic $24.99/month",nbl_plus:"NBL Plus $40/month",founders_deluxe:"Founder’s Deluxe $100/month"}[plan];
      if(!window.confirm(`Continue with ${label}?`))return;
    }
    // Restore each control to its original status; held Learning/Foundation
    // checkout must never become clickable after an unrelated failed checkout.
    const initialDisabled=new Map(billingButtons.map(button=>[button,button.disabled]));
    const portalWasDisabled=Boolean(billingPortal?.disabled);
    billingButtons.forEach(button=>button.disabled=true);
    if(billingPortal) billingPortal.disabled=true;
    if(billingStatus) billingStatus.textContent=portal?"Opening secure billing…":"Preparing secure checkout…";
    try{
      const result=portal
        ?await window.NBLBillingBridge.portal()
        :await window.NBLBillingBridge.checkout(plan);
      if(result?.signInRequired){
        if(billingStatus) billingStatus.textContent="Sign in with your NBL account before checkout.";
        location.href=result.signInUrl;
        return;
      }
      const payload=result?.payload||{};
      if(billingStatus){
        billingStatus.textContent=payload?.route==="manage_existing_subscription"
          ?(payload?.message||"Opening billing management for your existing membership…")
          :"Opening Stripe secure checkout…";
      }
      location.href=result.destination;
    }catch(error){
      if(billingStatus) billingStatus.textContent=error?.message||"Secure billing is temporarily unavailable.";
    }finally{
      billingButtons.forEach(button=>button.disabled=initialDisabled.get(button)??true);
      if(billingPortal) billingPortal.disabled=portalWasDisabled;
    }
  };
  billingButtons.forEach(button=>button.addEventListener("click",()=>{
    if(button.disabled) return;
    return runBillingAction({plan:button.dataset.nblBillingPlan||""});
  }));
  billingPortal?.addEventListener("click",()=>runBillingAction({portal:true}));

  chatDrawerAccountAction.addEventListener("click",async()=>{
    try{
      const clerk=await getNblClerk();
      if(clerk?.isSignedIn){
        await clerk.signOut();
        cancelActiveBeansChat();
        beansAccountGeneration++;
        closeLocalNavigation();
        setStillVisualTools(false);
        invalidateBeansHistoryLoad();
        plusAccessRequestGeneration++;
        beansIdentityUserId=null;
        beansHistoryLoadedFor=null;
        beansHistoryLoadingFor=null;
        plusAccessCheckedFor=null;
        plusAccessLoadingFor=null;
        plusAllowed=false;
        clearBeansTranscript("You are signed out. Sign in to keep your history.");
        showPlusLocked("Sign in with your NBL account to check NBL Unreasonable Doubts access.",{signedOut:true});
        startNewBeansConversation();
        setChatDrawerOpen(false);
        return;
      }
    }catch{}
    location.href=accountPortalUrl("/sign-in");
  });

  nblQuickToggle.addEventListener("click",()=>setNblQuickMenu(nblQuickSelector.hidden));
  nblQuickSelector.querySelector('[data-nbl-quick="beans"]').addEventListener("click",()=>{
    setNblQuickMenu(false);setChatMode("beans");
  });
  nblQuickSelector.querySelector('[data-nbl-quick="grey"]').addEventListener("click",()=>{
    setNblQuickMenu(false);setChatMode("plus"); // Existing Grey authentication + LOCKE
  });
  nblQuickSelector.addEventListener("keydown",event=>{
    if(event.key==="Escape"){setNblQuickMenu(false);nblQuickToggle.focus();}
  });
  nblQuickSelector.addEventListener("focusout",()=>{
    if(!nblQuickSelector.matches(":focus-within"))setNblQuickMenu(false);
  });
  nblQuickSelector.addEventListener("mouseleave",()=>{
    if(nblQuickTimer===null&&!nblQuickSelector.matches(":focus-within"))setNblQuickMenu(false);
  });
  for(const button of modeButtons){
    button.addEventListener("click",()=>setChatMode(button.dataset.nblChatMode));
  }
  const modeTabList=beansPanel.querySelector('[role="tablist"]');
  modeTabList.addEventListener("keydown",event=>{
    if(!["ArrowRight","ArrowLeft","Home","End"].includes(event.key)) return;
    event.preventDefault();
    const currentIndex=modeButtons.indexOf(document.activeElement);
    const nextIndex=event.key==="Home"?0:event.key==="End"?modeButtons.length-1:(currentIndex+(event.key==="ArrowRight"?1:-1)+modeButtons.length)%modeButtons.length;
    setChatMode(modeButtons[nextIndex].dataset.nblChatMode,{focusInput:false});
    modeButtons[nextIndex].focus();
  });

  void getNblClerk().then(clerk=>{
    if(typeof clerk?.addListener!=="function") return;
    beansIdentityUserId=currentClerkUserId();
    beansAuthNote.hidden=Boolean(beansIdentityUserId);
    void updateChatDrawerAccountAction();
    clerk.addListener(()=>{
      const nextUserId=currentClerkUserId();
      beansAuthNote.hidden=Boolean(nextUserId);
      const accountChanged=nextUserId!==beansIdentityUserId;
      if(!accountChanged){
        if(!beansPanel.hidden) void updateChatDrawerAccountAction();
        return;
      }
      resetBeansVoice();
      beansIdentityUserId=nextUserId;
      cancelActiveBeansChat();
      beansAccountGeneration++;
      closeLocalNavigation();
      setStillVisualTools(false);
      invalidateBeansHistoryLoad();
      drawerHistoryRequestGeneration++;
      plusAccessRequestGeneration++;
      beansHistoryLoadedFor=null;
      plusAccessCheckedFor=null;
      plusAccessLoadingFor=null;
      plusAllowed=false;
      clearBeansTranscript(nextUserId?"Account changed. Saved history is loading…":"You are signed out. Sign in to keep your history.");
      showPlusLocked(nextUserId?"Checking NBL Unreasonable Doubts access…":"Sign in with your NBL account to check NBL Unreasonable Doubts access.",{signedOut:!nextUserId});
      if(beansPanel.hidden) return;
      if(chatDrawer.classList.contains("is-open")||desktopBeansMenu.matches){
        void renderChatDrawerHistory();
        void updateChatDrawerAccountAction();
      }
      if(activeChatMode==="plus") void refreshPlusAccess({force:true});
      else void loadSignedInBeansHistory();
    });
  }).catch(()=>{beansAuthNote.hidden=false;});

  // Resume only a recent, same-tab Canva authorization for the same NBL member.
  if(["canva_connected","canva_failed","canva_expired","canva_not_configured"].includes(stillReturnStatus)){
    let resume=null;
    try{resume=JSON.parse(sessionStorage.getItem(stillResumeKey)||"null");sessionStorage.removeItem(stillResumeKey);}catch{}
    if(resume?.userId&&Number(resume.expiresAt)>Date.now()){
      void getNblClerk().then(()=>{
        if(currentClerkUserId()!==resume.userId)return;
        openBeans();
        setStillVisualTools(true);
      }).catch(()=>{});
    }
  }
  beansToggle.addEventListener("click",openBeans);
  beansClose.addEventListener("click",closeBeans);
  beansPanel.addEventListener("click",event=>{
    if(event.target===beansPanel) closeBeans();
    else if(!beansToolsMenu.hidden&&!event.target.closest("[data-nbl-tools-menu],[data-nbl-tools-toggle]")){
      setBeansToolMenu(false);
    }
  });
  beansPanel.addEventListener("keydown",event=>{
    if(event.key==="Escape"&&!beansToolsMenu.hidden){
      event.stopPropagation();
      setBeansToolMenu(false);
      beansToolsToggle.focus();
    }
  });

  const searchForm=searchPanel.querySelector("[data-nbl-search-form]");
  const searchInput=searchPanel.querySelector("#nbl-search-input");
  const searchSubmit=searchForm.querySelector('button[type="submit"]');
  const searchStatus=searchPanel.querySelector("[data-nbl-search-status]");
  const searchResults=searchPanel.querySelector("[data-nbl-search-results]");
  const searchGoogle=searchPanel.querySelector("[data-nbl-search-google]");
  const searchMeta=searchPanel.querySelector("[data-nbl-search-meta]");
  const searchClose=searchPanel.querySelector("[data-nbl-search-close]");
  let activeSearchController=null;

  const closeSearch=()=>{
    activeSearchController?.abort();
    activeSearchController=null;
    setModalIsolation(searchPanel,false);
    searchPanel.hidden=true;
    document.body.classList.remove("nbl-search-open");
    if(searchTrigger){
      searchTrigger.setAttribute("aria-expanded","false");
      searchTrigger.focus();
    }
  };

  const openSearch=()=>{
    setOpen(false);
    if(!beansPanel.hidden) closeBeans();
    searchPanel.hidden=false;
    setModalIsolation(searchPanel,true);
    document.body.classList.add("nbl-search-open");
    if(searchTrigger) searchTrigger.setAttribute("aria-expanded","true");
    window.setTimeout(()=>searchInput.focus(),20);
  };

  const clearSearchResults=()=>{
    searchResults.replaceChildren();
    searchGoogle.hidden=true;
  };

  const renderSearchResults=payload=>{
    clearSearchResults();
    const results=Array.isArray(payload?.results)?payload.results:[];
    if(payload?.status==="results"&&results.length){
      searchStatus.textContent=`Found ${results.length} NBL result${results.length===1?"":"s"}.`;
      for(const result of results){
        const card=document.createElement("article");
        card.className="nbl-search-result";
        const title=document.createElement("h3");
        title.textContent=typeof result?.title==="string"?result.title:"New Beansland";
        const excerpt=document.createElement("p");
        excerpt.textContent=typeof result?.excerpt==="string"?result.excerpt:"";
        card.append(title,excerpt);
        const rawSourceUrl=typeof result?.sourceUrl==="string"?result.sourceUrl.trim():"";
        let sourceUrl="";
        if(rawSourceUrl){
          try{
            const parsedSourceUrl=new URL(rawSourceUrl,location.origin);
            if(parsedSourceUrl.protocol==="https:") sourceUrl=parsedSourceUrl.href;
          }catch{}
        }
        if(sourceUrl){
          const sourceLink=document.createElement("a");
          sourceLink.className="nbl-search-source";
          sourceLink.href=sourceUrl;
          sourceLink.textContent="View public source";
          card.append(sourceLink);
        }
        searchResults.append(card);
      }
    }else{
      searchStatus.textContent=payload?.message||"That is not in the public New Beansland search yet. Try again later.";
      if(payload?.status==="not_found"){
        const query=typeof payload?.query==="string"?payload.query:searchInput.value.trim();
        searchGoogle.href=`https://www.google.com/search?q=${encodeURIComponent(query)}`;
        searchGoogle.hidden=false;
      }
    }

    searchMeta.textContent="New Beansland public search";
  };

  searchForm.addEventListener("submit",async event=>{
    event.preventDefault();
    const query=searchInput.value.trim().replace(/\s+/g," ");
    if(!query){
      searchStatus.textContent="Type something from New Beansland to search.";
      return;
    }

    activeSearchController?.abort();
    const controller=new AbortController();
    activeSearchController=controller;
    clearSearchResults();
    searchSubmit.disabled=true;
    searchInput.disabled=true;
    searchStatus.textContent="Searching New Beansland…";
    searchMeta.textContent="New Beansland public search";

    try{
      const response=await fetch(`${NBL_SEARCH_API}?q=${encodeURIComponent(query)}`,{
        method:"GET",
        headers:{Accept:"application/json"},
        cache:"no-store",
        credentials:"omit",
        signal:controller.signal
      });
      let payload=await response.json().catch(()=>({}));
      if(!response.ok){
        throw new Error(payload?.message||"NBL Search is not ready right now.");
      }
      if(/\b(price|pricing|prices|cost|costs|plan|plans|membership|how much)\b/i.test(query)&&["results","not_found"].includes(payload?.status)){
        const catalogText=[
          `${NBL_PRODUCT_PLANS.free.name}: ${NBL_PRODUCT_PLANS.free.price}, 20 replies for up to seven days; then choose ${NBL_PRODUCT_PLANS.allInOne.name} at ${NBL_PRODUCT_PLANS.allInOne.price}.`,
          `${NBL_PRODUCT_PLANS.allInOne.name}: ${NBL_PRODUCT_PLANS.allInOne.price}, eligible NBL services included.`,
          `${NBL_PRODUCT_PLANS.nblPlus.name}: ${NBL_PRODUCT_PLANS.nblPlus.price}.`,
          `${NBL_PRODUCT_PLANS.foundersDeluxe.name}: ${NBL_PRODUCT_PLANS.foundersDeluxe.price}.`,
          `${NBL_PRODUCT_PLANS.getMore.name}: ${NBL_PRODUCT_PLANS.getMore.price}, ${NBL_PRODUCT_PLANS.getMore.replies}.`,
          `${NBL_PRODUCT_PLANS.nblUsage.name}: ${NBL_PRODUCT_PLANS.nblUsage.price}, purchased usage credits separately.`,
          "Learning is under construction and not accepting payment or publishing tuition prices.",
          "New memberships can be purchased only after the NBL account checkout has been connected to the updated Stripe prices."
        ].join(" ");
        payload={...payload,status:"results",results:[{title:"New Beansland public plan catalog",excerpt:catalogText,sourceUrl:"https://newbeansland.org/nbl-chat-support.html"},...(Array.isArray(payload?.results)?payload.results:[])]};
      }
      renderSearchResults(payload);
    }catch(error){
      if(error?.name==="AbortError") return;
      clearSearchResults();
      searchStatus.textContent=error?.message||"NBL Search is not ready right now. Try again later.";
      searchMeta.textContent="New Beansland public search";
    }finally{
      if(activeSearchController===controller) activeSearchController=null;
      searchSubmit.disabled=false;
      searchInput.disabled=false;
    }
  });

  searchClose.addEventListener("click",closeSearch);
  searchPanel.addEventListener("click",event=>{
    if(event.target===searchPanel) closeSearch();
  });

  const menu=header.querySelector(".nbl-world-menu");
  const setOpen=open=>{
    if(!menu) return;
    header.classList.toggle("is-open",open);
    document.body.classList.toggle("nbl-world-menu-open",open);
    menu.setAttribute("aria-expanded",open?"true":"false");
    menu.setAttribute("aria-label",open?"Close New Beansland worlds":"Open New Beansland worlds");
    menu.textContent=open?"Close":"Worlds";
  };
  if(menu){
    menu.addEventListener("click",()=>setOpen(!header.classList.contains("is-open")));
    header.querySelectorAll(".nbl-world-nav a").forEach(a=>a.addEventListener("click",()=>setOpen(false)));
  }
  window.addEventListener("popstate",()=>{
    if(beansPanel.hidden) return;
    if(chatDrawer.classList.contains("is-open")){
      setChatDrawerOpen(false);
      if(chatHistoryEntry) window.history.pushState({...window.history.state,nblChatOverlay:chatHistoryEntry},"",location.href);
      return;
    }
    closeBeans({fromPopState:true});
  });
  document.addEventListener("keydown",event=>{
    if(event.key!=="Escape") return;
    if(!beansPanel.hidden){
      if(chatDrawer.classList.contains("is-open")){
        setChatDrawerOpen(false);
        return;
      }
      closeBeans();
      return;
    }
    if(!searchPanel.hidden){
      closeSearch();
      return;
    }
    if(menu) setOpen(false);
  });

  const legacy=[];
  if(room.key==="home") legacy.push(document.querySelector("body > .site-header"));
  if(room.key==="university") legacy.push(document.querySelector("body > .site-header"));
  if(room.key==="books") legacy.push(document.querySelector("body > .site-header"));
  if(room.key==="clothing") legacy.push(document.querySelector("body > .header"));
  if(room.key==="studio") legacy.push(document.querySelector(".studio-header .back"));
  if(room.key==="about") legacy.push(document.querySelector("main.wrap > .top"));
  if(room.key==="office") legacy.push(document.querySelector(".home-button"));
  legacy.filter(Boolean).forEach(el=>el.classList.add("nbl-world-legacy-header"));

  if(room.key==="home"){
    const oldFooter=document.querySelector("body > footer:not(.nbl-world-footer), main > footer:not(.nbl-world-footer), body > .footer:not(.nbl-world-footer), main > .footer:not(.nbl-world-footer)");
    if(oldFooter) oldFooter.classList.add("nbl-world-legacy-footer");
  }

  document.body.prepend(header);
  document.body.append(searchPanel);
  document.body.append(beansPanel);
  // Still is an NBL Studios camera/editor tool, not a global floating assistant.
  // Open it through /still.html or the existing Pulse editing tools.
  // Independent presentation layer around the existing real Beans chat.
  // No screenshot-as-a-background, no generated wardrobe, no change to the AI runtime.
  const beansExperienceScript=document.createElement("script");
  beansExperienceScript.src="/nbl-beans-experience.js?v=20261212-simple-composer";
  beansExperienceScript.src += "&bag=20261118&mirror=20261228";
  beansExperienceScript.async=true;
  document.body.appendChild(beansExperienceScript);
  // Account-bound Bag assistance is separate from the privacy-preserving
  // Beans appearance module. Never add network fetching to that module.
  const beansShoppingScript=document.createElement("script");
  beansShoppingScript.src="/nbl-beans-shopping.js?v=20261118-live-bag-guide";
  beansShoppingScript.async=true;
  document.body.appendChild(beansShoppingScript);
  document.body.classList.add("nbl-world-ready");
  setupNblAccountUi(header);

  if(room.key==="home"&&!document.querySelector(".nbl-beta-signup")){
    const beta=document.createElement("section");
    beta.className="nbl-beta-signup";
    beta.setAttribute("aria-labelledby","nbl-beta-title");
    beta.innerHTML=`
      <div class="nbl-beta-inner">
        <img class="nbl-beta-beans" src="/Beans_Hi_Basic.png" alt="Beans AI assistant">
        <p class="nbl-beta-kicker">Beans · What’s next</p>
        <h2 id="nbl-beta-title">Get updates on what Beans is building next.</h2>
        <p>Join the NBL email list for updates about future Beans features and upcoming testing opportunities.</p>
        <form class="nbl-beta-form">
          <label for="nbl-beta-email">Email address</label>
          <div class="nbl-beta-row">
            <input id="nbl-beta-email" name="email" type="email" autocomplete="email" placeholder="you@example.com" required>
            <button type="submit">Get future updates</button>
          </div>
          <small>Your address is not stored on this website. Submitting opens an email to New Beansland so you can request future-feature updates.</small>
        </form>
      </div>`;
    beta.querySelector("form").addEventListener("submit",event=>{
      event.preventDefault();
      const email=beta.querySelector("input").value.trim();
      if(!email) return;
      const subject=encodeURIComponent("Beans Future Features");
      const body=encodeURIComponent(`Please add ${email} to the Beans future-features update list.`);
      location.href=`mailto:founder@newbeansland.org?subject=${subject}&body=${body}`;
    });
    document.body.append(beta);
  }

  if(!document.querySelector(".nbl-world-footer")){
    const footer=document.createElement("footer");
    footer.className="nbl-world-footer";
    footer.innerHTML=room.key==="home"?`
      <div class="nbl-world-footer-inner">
        <p class="nbl-world-footer-mark"><strong>New Beansland™</strong> Stories. Questions. Worlds.</p>
        <nav class="nbl-world-footer-links" aria-label="New Beansland footer navigation">
          <a href="/about.html">About NBL</a>
          <a href="https://new-beansland.myshopify.com" target="_blank" rel="noopener noreferrer">Shop NBL</a>
          <span class="nbl-social-links" aria-label="New Beansland social media">
            <a class="nbl-social-link" href="https://www.facebook.com/share/1GmSXTMfDs/" target="_blank" rel="noopener noreferrer" aria-label="Facebook" title="Facebook">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073c0 6.026 4.388 11.02 10.125 11.927v-8.437H7.078v-3.49h3.047V9.414c0-3.025 1.792-4.695 4.533-4.695 1.312 0 2.686.236 2.686.236v2.969h-1.513c-1.491 0-1.956.93-1.956 1.885v2.264h3.328l-.532 3.49h-2.796V24C19.612 23.093 24 18.099 24 12.073z"/></svg>
            </a>
            <a class="nbl-social-link" href="https://www.youtube.com/@FounderNBL" target="_blank" rel="noopener noreferrer" aria-label="YouTube" title="YouTube">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2C0 8.1 0 12 0 12s0 3.9.5 5.8a3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1c.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8zM9.6 15.5v-7L15.9 12l-6.3 3.5z"/></svg>
            </a>
            <a class="nbl-social-link" href="https://www.instagram.com/newbeansland/" target="_blank" rel="noopener noreferrer" aria-label="Instagram" title="Instagram">
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" ry="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.4" cy="6.7" r="1.2"/></svg>
            </a>
            <a class="nbl-social-link" href="https://x.com/FounderNBL" target="_blank" rel="noopener noreferrer" aria-label="X" title="X">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.451-6.231zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77z"/></svg>
            </a>
          </span>
          <a href="/privacy.html">Privacy</a>
          <a href="/terms.html">Terms</a>
          <a href="/nbl-chat-support.html">Support</a>
          <a href="/nbl-chat-legal.html">Legal</a>
          <a href="mailto:founder@newbeansland.org">Contact</a>
        </nav>
      </div>`:`
      <div class="nbl-world-footer-inner">
        <p class="nbl-world-footer-mark"><strong>New Beansland™</strong> Stories. Questions. Worlds.</p>
        <nav class="nbl-world-footer-links" aria-label="New Beansland footer navigation">
          <a href="/about.html">About NBL</a>
          <a href="https://new-beansland.myshopify.com" target="_blank" rel="noopener noreferrer">Shop NBL</a>
          <a href="#nbl-search" data-nbl-open-search>Search NBL</a>
          <a href="https://www.youtube.com/@FounderNBL" target="_blank" rel="noopener noreferrer">YouTube</a>
          <a href="https://www.instagram.com/newbeansland/" target="_blank" rel="noopener noreferrer">Instagram</a>
          <a href="https://x.com/FounderNBL" target="_blank" rel="noopener noreferrer">X</a>
          <a href="/privacy.html">Privacy</a>
          <a href="/terms.html">Terms</a>
          <a href="/nbl-chat-support.html">Support</a>
          <a href="/nbl-chat-legal.html">Legal</a>
          <a href="mailto:founder@newbeansland.org">Contact</a>
        </nav>
      </div>`;
    document.body.append(footer);
  }

  const footerSearch=document.querySelector("[data-nbl-footer-search]");
  if(footerSearch){
    footerSearch.addEventListener("click",()=>{
      searchTrigger=footerSearch;
      if(searchPanel.hidden) openSearch();
      else closeSearch();
    });
  }
  document.addEventListener("click",event=>{
    const searchLink=event.target?.closest?.("[data-nbl-open-search]");
    if(!searchLink) return;
    event.preventDefault();
    searchTrigger=searchLink;
    openSearch();
  });

  // Android Beans can open this same zero-API-cost local reader via an in-app
  // browser tab. This query parameter never attaches/uploads a document.
  if(new URLSearchParams(window.location.search).get("nblpdf")==="1"){
    window.setTimeout(()=>{
      beansToolsMenu.querySelector('[data-nbl-tool="pdf-local"]')?.click();
    },0);
  }
  // Local model research is an internal tool: it loads only on an explicit
  // ?nblresearch=1 URL and never appears in the customer composer.
  if(document.getElementById("nbl-beans-panel")&&new URLSearchParams(window.location.search).get("nblresearch")==="1"){
    const researchScript=document.createElement("script");
    researchScript.src="/nbl-beans-hf-panel.js?v=20261211-optional";
    researchScript.defer=true;
    document.head.appendChild(researchScript);
  }

})();
