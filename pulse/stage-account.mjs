// Same public Clerk application used by the full Pulse runtime.
const key = "pk_live_Y2xlcmsubmV3YmVhbnNsYW5kLm9yZyQ";
export async function stageAccount() {
  const guest = document.querySelector("#guest");
  const signIn = document.querySelector("#signIn");
  const url = new URL(signIn.href);
  url.searchParams.set("redirect_url", location.href);
  signIn.href = url.href;
  if (!window.Clerk) {
    const domain = atob(key.split("_")[2]).replace(/\$$/, "");
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://" + domain + "/npm/@clerk/clerk-js@6/dist/clerk.browser.js";
      script.crossOrigin = "anonymous";
      script.dataset.clerkPublishableKey = key;
      script.onload = resolve;
      script.onerror = () => reject(new Error("NBL account service could not load."));
      document.head.append(script);
    });
  }
  const clerk = window.Clerk;
  await clerk.load();
  const actor = () => clerk.isSignedIn && clerk.session ? clerk.user?.id : null;
  const initial = actor();
  clerk.addListener(() => {
    if (initial !== actor()) {
      document.body.hidden = true;
      location.reload();
    }
  });
  guest.hidden = Boolean(initial);
  return initial ? () => actor() === initial ? initial : null : null;
}
