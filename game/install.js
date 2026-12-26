// Putting the game on the home screen, where it opens without the browser round it.
// Android gives the page a way to ask. An iPhone gives none, so there the button shows how it is done.
// Android may offer before this has loaded: start.js keeps that offer in window.offered.
import { $ } from './dom.js';

const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1),
  installed = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches,
  phone = matchMedia('(pointer: coarse)').matches;
let offer = null;

const show = on => ($('install').hidden = !on);

if (phone && !installed) {
  show(apple);
  const take = e => {
    e.preventDefault(); // the button asks, so the browser need not
    offer = e;
    show(true);
  };
  addEventListener('beforeinstallprompt', take);
  if (window.offered) take(window.offered);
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
