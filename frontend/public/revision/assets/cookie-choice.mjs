// The switch on the cookie page. The visit counting scripts read the same key.
const KEY = 'ah-measurement', box = document.querySelector('[data-choice]');
const signalled = navigator.doNotTrack === '1' || navigator.globalPrivacyControl === true;
const off = () => { try { return localStorage.getItem(KEY) === 'off'; } catch { return true; } };
function show() {
  const button = box.querySelector('[data-toggle]');
  box.querySelector('[data-state]').textContent = signalled ? 'Visit counting is off, because your browser asks sites not to track you.' : off() ? 'Visit counting is off in this browser.' : 'Visit counting is on in this browser.';
  button.textContent = off() ? 'Turn it on' : 'Turn it off'; button.hidden = signalled; box.hidden = false;
}
box.querySelector('[data-toggle]').addEventListener('click', () => {
  try {
    if (off()) localStorage.removeItem(KEY);
    else {
      localStorage.setItem(KEY, 'off');
      document.cookie = 'ah_landing_source=; Path=/; Max-Age=0; SameSite=Lax';
      for (const k of Object.keys(sessionStorage)) if (k.startsWith('ah-acquisition-v1')) sessionStorage.removeItem(k);
    }
  } catch { /* With storage blocked nothing is counted, and the text above already says so. */ }
  show();
});
document.querySelector('[data-fallback]').hidden = true;
show();
