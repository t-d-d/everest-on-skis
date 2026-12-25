// Looking about by moving the phone.
import { $ } from './dom.js';
import { tilt } from './state.js';
import { toast } from './hud.js';

// Looking by moving the phone. Android just sends the readings; an iPhone asks once, and only straight after a tap, so that is when he sets off
const DO = window.DeviceOrientationEvent,
  asks = typeof DO?.requestPermission === 'function';
let tiltOk = !asks;
export const tiltShow = () => {
  $('tilt').hidden = !document.body.classList.contains('touch') || !(asks || tilt.seen);
};
if (DO)
  addEventListener('deviceorientation', e => {
    const was = tilt.seen;
    tilt.read(e.alpha, e.beta, e.gamma, screen.orientation?.angle ?? window.orientation ?? 0, e.timeStamp / 1000);
    if (!was && tilt.seen) tiltShow();
  });
export function tiltAsk() {
  if (!asks || tiltOk || tilt.seen || !$('look').checked || $('tilt').hidden) return;
  DO.requestPermission()
    .then(r => {
      tiltOk = r === 'granted';
      if (!tiltOk) throw 0;
    })
    .catch(() => {
      $('look').checked = tilt.on = false;
      toast('Drag with two fingers to look around');
    });
}
