// Hero actions reuse existing Pulse controls — no new posting/live logic.
// Signed-out visitors are sent to sign in first, then land back on Pulse.
const signedOut = () => document.getElementById('socialApp')?.hidden;
const toSignIn = () => { location.href = 'https://accounts.newbeansland.org/sign-in?redirect_url=' + encodeURIComponent('https://newbeansland.org/pulse/'); };
document.getElementById('pulseHeroFindPeople')?.addEventListener('click', () => {
  if (signedOut()) return toSignIn();
  document.querySelector('[data-feed="friends"]')?.click();
  document.getElementById('friendsPanel')?.scrollIntoView({ behavior: 'smooth' });
});
document.getElementById('pulseHeroGoLive')?.addEventListener('click', () => {
  if (signedOut()) return toSignIn();
  document.querySelector('[data-view="live"]')?.click();
  document.getElementById('pulseLive')?.scrollIntoView({ behavior: 'smooth' });
});
document.getElementById('pulseHeroPost')?.addEventListener('click', (e) => {
  if (signedOut()) { e.preventDefault(); toSignIn(); }
});
