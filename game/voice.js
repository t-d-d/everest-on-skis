// The sound and the radio.
import { Sound } from './audio.js';
import { G } from './state.js';
import { Radio } from './radio.js';
import { $ } from './dom.js';
import { note } from './hud.js';
import { signFor } from './signs.js';
import { AHEAD } from './places.js';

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
    const ahead = !p.to && p.grade && !p.way ? AHEAD[p.grade] + ' from here' : '', // it is his to stop or go on
      high = p.alt.toLocaleString('en-GB') + ' m';
    if (w) note(p.n, p.say + (ahead && ` ${ahead[0].toUpperCase()}${ahead.slice(1)}.`), 9500);
    else note(p.n, high + (p.to ? ', down to ' + p.to : ahead && ', ' + ahead), 4500);
  }
  radio.last = radio.t;
  radio.place(p);
};
