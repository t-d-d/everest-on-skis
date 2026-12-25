// Putting the game on the home screen, where it opens without the browser round it.
// Android gives the page a way to ask. An iPhone gives none, so there the button shows how it is done.
// This has its own script tag, because Android may offer before the rest of the game has loaded.
import { $ } from './dom.js';

const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1),
  installed = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches,
  phone = matchMedia('(pointer: coarse)').matches;
let offer = null;

const show = on => ($('install').hidden = !on);

if (phone && !installed) {
  show(apple);
  addEventListener('beforeinstallprompt', e => {
    e.preventDefault(); // the button asks, so the browser need not
    offer = e;
    show(true);
  });
  addEventListener('appinstalled', () => show(false));
}
$('install').onclick = async () => {
  if (!offer) return $('how').showModal();
  const o = offer;
  offer = null; // it can be used once. If he says no, the browser may offer again
  show(false);
  await o.prompt();
};
$('how').onclick = e => {
  if (e.target === $('how') || e.target.closest('button')) $('how').close();
};
