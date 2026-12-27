// Same public Clerk application used by the full Pulse runtime.
const key = "pk_live_Y2xlcmsubmV3YmVhbnNsYW5kLm9yZyQ";

// One shared account boot per page. My Pulse loads several modules that
// each need the signed-in actor (status adapter, Shia friend control);
// before this, every caller appended its own Clerk script and called
// clerk.load() concurrently, which could leave the page looking signed
// out ("Join / Sign in" + "Not checked") while Pulse Home and Connect —
// one caller each — recognized the same Founder session. All callers
// now await the same promise, and a failed boot can be retried by a
// later caller instead of poisoning the page.
let bootPromise = null;

async function loadClerkScript() {
  if (window.Clerk) return;
  const domain = atob(key.split("_")[2]).replace(/\$$/, "");
  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://" + domain + "/npm/@clerk/clerk-js@6/dist/clerk.browser.js";
        script.crossOrigin = "anonymous";
        script.dataset.clerkPublishableKey = key;
        script.onload = resolve;
        script.onerror = () => reject(new Error("NBL account service could not load."));
        document.head.append(script);
      });
      if (window.Clerk) return;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error("NBL account service could not load.");
}

async function boot() {
  await loadClerkScript();
  const clerk = window.Clerk;
  await clerk.load();
  const actor = () => clerk.isSignedIn && clerk.session ? clerk.user?.id : null;
  // Session restore can land a beat after load() resolves. Give it a
  // short window before declaring the visitor a guest, so a signed-in
  // resident is never shown the Join/Sign in panel by a race.
  let initial = actor();
  if (!initial) {
    initial = await new Promise((resolve) => {
      let stop;
      let settled = false;
      const finish = (current) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (typeof stop === "function") stop();
        resolve(current);
      };
      const timer = setTimeout(() => finish(actor()), 2500);
      stop = clerk.addListener(() => {
        const current = actor();
        if (current) finish(current);
      });
      // Clerk may call the listener synchronously during subscription.
      if (settled && typeof stop === "function") stop();
      else if (actor()) finish(actor());
    });
  }
  let invalidated = false;
  const invalidate = () => {
    if (!invalidated && initial !== actor()) {
      invalidated = true;
      document.body.hidden = true;
      location.reload();
    }
  };
  clerk.addListener(invalidate);
  // Cover a session transition between restore and listener registration.
  invalidate();
  return { actor, initial };
}

export async function stageAccount() {
  const guest = document.querySelector("#guest");
  const signIn = document.querySelector("#signIn");
  if (signIn) {
    const url = new URL(signIn.href);
    url.searchParams.set("redirect_url", location.href);
    signIn.href = url.href;
  }
  if (!bootPromise) {
    bootPromise = boot().catch((error) => {
      bootPromise = null;
      throw error;
    });
  }
  const { actor, initial } = await bootPromise;
  if (guest) guest.hidden = Boolean(initial);
  return initial ? () => actor() === initial ? initial : null : null;
}
