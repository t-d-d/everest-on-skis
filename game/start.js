// Starts the game, and never with old and new files mixed. A browser keeps each file for a while without asking (GitHub Pages: ten minutes, each its own ten),
// so after an update it can have the new page and an old file that does not know what a new button is for. The site's date says whether anything is new. If so, all of it is asked for again first.
const PAGE = location.pathname,
  KEY = 'built:' + PAGE, // each mountain has a page, and the test version has its own
  FIRST = ['install.js', 'main.js'],
  BESIDE = ['worker.js'], // started later, by helper.js
  NAMED = /\b(?:from|import)\s*\(?\s*'(\.[^']+\.js)'/g;

// every file the game is made of, each one asked for again: what one names is asked for next
async function renew() {
  const seen = new Set(),
    ask = async url => {
      if (seen.has(url)) return;
      seen.add(url);
      const r = await fetch(url, { cache: 'no-cache' });
      if (!r.ok) throw new Error(url + ' ' + r.status);
      await Promise.all([...(await r.text()).matchAll(NAMED)].map(m => ask(new URL(m[1], url).href)));
    };
  const style = document.querySelector('link[href$="/style.css"]');
  await Promise.all([...[...FIRST, ...BESIDE].map(f => ask(new URL(f, import.meta.url).href)), fetch(style.href, { cache: 'no-cache' })]);
  style.after(style.cloneNode()); // the page may have begun with the old one
}
// true if the page itself is an old one, and is being loaded again
async function check() {
  const r = await fetch(PAGE, { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout?.(4000) }),
    built = r.ok && r.headers.get('last-modified');
  if (!built) return false;
  const old = Math.abs(Date.parse(built) - Date.parse(document.lastModified)) > 1500 && sessionStorage.getItem(KEY) !== built;
  if (!old && localStorage.getItem(KEY) === built) return false;
  await renew();
  localStorage.setItem(KEY, built);
  if (!old) return false;
  sessionStorage.setItem(KEY, built); // once is enough
  await fetch(PAGE, { cache: 'reload' });
  location.reload();
  return true;
}
addEventListener('beforeinstallprompt', e => {
  if (!matchMedia('(pointer: coarse)').matches) return;
  e.preventDefault();
  window.offered = e; // for install.js, which may not be here yet
});
let again = false;
try {
  again = await check();
} catch (e) {
  console.warn('could not ask for a newer version', e); // no signal, or no storage: go with what there is
}
if (!again) for (const f of FIRST) import('./' + f);
