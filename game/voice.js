// The sound and the radio.
import { Sound } from './audio.js';
import { G } from './state.js';
import { Radio } from './radio.js';
import { $ } from './dom.js';
import { note } from './hud.js';
import { signFor } from './signs.js';

export const snd = new Sound();
G.talk = true;
G.show = false; // the two kinds of help: the radio, and the path on the snow. With neither, he finds his own way
export const radio = (G.radio = new Radio(
  snd,
  t => {
    const e = $('cap');
    e.textContent = t;
    e.classList.toggle('on', !!t && $('caps').checked);
  },
  signFor,
));
export const arrive = p => {
  {
    const w = G.show && !G.talk;
    note(p.n, w ? p.say : p.alt.toLocaleString('en-GB') + ' m' + (p.to ? ', down to ' + p.to : ''), w ? 9500 : 4500);
  }
  radio.last = radio.t;
  radio.place(p);
};
