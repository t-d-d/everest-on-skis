// While the feel of it is being tried out: a few numbers in how he turns his skis across and throws his weight, on sliders in the settings. The middle of each is the best guess so far, and what the tests are run with.
// Once they are settled they go back to where they belong, in skier.js and gameplay.js, and this file and its sliders go
import { $ } from './dom.js';
import { PLAY } from './gameplay.js';

const KEPT = 'feel';
// [what it says, all the way left, the middle, all the way right, how it reads]
const LIST = {
  quick: ['A full throw: your thumb crosses in', 0.07, 0.15, 0.32, v => `${v.toFixed(2)} s`], // from one side to the other
  slow: ['Only steering: your thumb takes', 0.25, 0.5, 1, v => `${v.toFixed(2)} s or more`],
  swing: ['On the flat, a full throw swings his skis', 0.9, 1.7, 2.8, v => `${Math.round((v * 57.3) / 5) * 5}°`], // rad
  takes: ['and that swing takes about', 0.5, 0.9, 1.6, v => `${v.toFixed(1)} s`],
  tips: ['Close to what he can hold in a skid, the picture tips by', 5, 14, 28, v => `${Math.round(v)}°`],
  across: ['Thumb right back: skis across his path by', 40, 60, 85, v => `${Math.round(v)}°`],
  carve: ['A clean carve from thumb forward by', 0.25, 0.5, 0.95, v => `${Math.round(v * 100)}%`], // of its way. The further, the more his skis skid with the thumb in the middle
};
export const FEEL = {};
const at = {}; // where each slider is, 0 to 1
const put = (k, x) => {
  const [, a, m, b] = LIST[k];
  at[k] = x;
  FEEL[k] = x < 0.5 ? a * (m / a) ** (x * 2) : m * (b / m) ** (x * 2 - 1);
};
let kept = {};
try {
  kept = JSON.parse(localStorage.getItem(KEPT)) ?? {};
} catch {}
for (const k in LIST) put(k, kept[k] >= 0 && kept[k] <= 1 ? kept[k] : 0.5);

// those he has moved, to go with the figures of his runs
export const moved = () => Object.fromEntries(Object.keys(LIST).flatMap(k => (at[k] === 0.5 ? [] : [[k, +FEEL[k].toFixed(2)]])));

// those of the throw do nothing while it is off
const SHOWN = Object.keys(LIST).filter(k => PLAY.throws || !['quick', 'slow', 'swing', 'takes'].includes(k));
export function feelInit() {
  const p = document.createElement('details');
  p.id = 'feel';
  p.innerHTML = `<summary>Try the feel (for testing)</summary>${SHOWN
    .map(
      k =>
        `<label for="feel-${k}"><span>${LIST[k][0]} <b></b></span><input type="range" id="feel-${k}" min="0" max="1" step="0.05"></label>`,
    )
    .join('')}<button id="feel0">All back to the middle</button>`;
  $('set').append(p);
  const show = k => {
      const e = $('feel-' + k);
      e.value = at[k];
      e.previousElementSibling.lastChild.textContent = LIST[k][4](FEEL[k]);
    },
    keep = () => {
      try {
        localStorage.setItem(KEPT, JSON.stringify(at));
      } catch {}
    };
  for (const k of SHOWN) {
    show(k);
    $('feel-' + k).oninput = e => {
      put(k, +e.target.value);
      show(k);
      keep();
    };
  }
  $('feel0').onclick = () => {
    for (const k of SHOWN) {
      put(k, 0.5);
      show(k);
    }
    keep();
  };
}
