// The snow in colours: a big sign for what is coming, with what to do about it, and a small badge by his speed for what he is on.
// The sign is part of the help, so there is none for someone who finds his own way. The badge is always there, like the speed and the slope
import { $ } from './dom.js';
import { G } from './state.js';
import { height, out, rockAt, slickAt, crustAt, softAt } from './core.js';
import { MOUNTAIN } from './day.js';

const DUST = !!MOUNTAIN.world.dust,
  pic = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
// name, what to do, the short name on the badge, the picture. The worst comes first: it takes the place of the others
export const KINDS = {
  crevasse: ['Crevasse', 'Stop!', '', 'M2 7h6l2.5 3L8 13l2.5 3.5L9 21M22 7h-5l2 3.5-3 3 2 3.5-1.5 4'],
  rock: ['Rocks', 'Stop, or steer round', 'Rock', 'M2.5 19.5l5-11 3.5 4 3-6.5 7.5 13.5zM7.5 8.5l1 6M14 6l1.5 7'],
  ice: [
    'Ice',
    'Skis flat, don’t turn',
    'Ice',
    'M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2L3.8 16.8M9.5 4L12 6.5 14.5 4M9.5 20l2.5-2.5 2.5 2.5M3.5 10.5l3.4-1-.9-3.4M20.5 13.5l-3.4 1 .9 3.4M20.5 10.5l-3.4-1 .9-3.4M3.5 13.5l3.4 1-.9 3.4',
  ],
  crust: [
    'Crust',
    'Easy turns, or it breaks',
    'Crust',
    'M2.5 8h7l2 3.5L10 15M21.5 8h-7l-1 3M10 15l4.5 1.5L13 20M2.5 8v8.5L7 20M21.5 8v7l-3 5',
  ],
  soft: DUST
    ? ['Deep dust', 'Smooth, round turns', 'Dust', 'M2.5 19c2-5 4-7 6.5-7s3 2 5 2 3-4 5-4 2.5 3 2.5 9zM6 7h.1M11 5h.1M16 6h.1M9 9h.1']
    : ['Soft snow', 'Smooth, round turns', 'Soft', 'M2.5 19c2-5 4-7 6.5-7s3 2 5 2 3-4 5-4 2.5 3 2.5 9zM6 7h.1M11 5h.1M16 6h.1M9 9h.1'],
  firm: ['', '', 'Firm', 'M7 3v18M10.5 3v18M14 3v18M17.5 3v18'],
};
const WORST = ['crevasse', 'rock', 'ice', 'crust', 'soft'],
  AGAIN = { crevasse: 1, rock: 3, ice: 2.5, crust: 2.5, soft: 6 }; // seconds before the same one comes back
let on = '',
  t = 0, // how long it has been up
  gone = 0, // how long since what it warns of was last seen
  tick = 0,
  least = 0,
  clock = 0,
  cool = {};

// what lies ahead on the way he is going, worst first. Only what he is not on already
export function ahead(s) {
  const v = s.speed;
  if (v < 1.2) return '';
  const vx = s.v.x / v,
    vz = s.v.z / v,
    far = 6 + v * 2.3;
  for (let d = 3; d < far; d += 1.1) {
    height(s.p.x + vx * d, s.p.z + vz * d, 1);
    if (out.carve > 0.5) return 'crevasse';
  }
  if (s.foot) return ''; // the rest only matters on skis
  for (const b of s.rocks?.list ?? []) {
    const x = b.x - s.p.x,
      z = b.z - s.p.z,
      d = x * vx + z * vz;
    if (d > 1 && d < far && Math.abs(x * vz - z * vx) < b.r + 0.5) return 'rock';
  }
  const at = [1.1, 1.5, 1.9, 2.3, 2.7].map(q => [s.p.x + s.v.x * q, s.p.z + s.v.z * q]),
    much = (f, least) => at.filter(q => f(...q) > least).length > 1;
  if (s.stony < 0.2 && much(rockAt, 0.5)) return 'rock';
  if (v < 3) return '';
  if (s.slick < 0.2 && much(slickAt, 0.5)) return 'ice';
  if (s.crust < 0.2 && much(crustAt, 0.5)) return 'crust';
  if (s.soft < 0.3 && much((x, z) => (crustAt(x, z) < 0.3 ? softAt(x, z) : 0), 0.5)) return 'soft';
  return '';
}
// what he is on
export const under = s =>
  s.stony > 0.4 ? 'rock' : s.slick > 0.35 ? 'ice' : s.crust * (1 - s.gone) > 0.5 ? 'crust' : s.soft > 0.35 ? 'soft' : 'firm';

function put(k) {
  const e = $('sign');
  if (on && on !== k) cool[on] = clock + AGAIN[on];
  on = k;
  t = gone = 0;
  e.className = k ? 'on ' + k : e.className.replace('on ', '');
  if (k) e.innerHTML = `${pic(KINDS[k][3])}<span><b>${KINDS[k][0]}</b><i>${KINDS[k][1]}</i></span>`;
}
// the radio says it too, and then the sign stands in for the caption. Says whether it does
const SAID = { crev: 'crevasse', rock: 'rock', ice: 'ice', soft: 'soft', crust: 'crust', deep: 'soft' };
export function signFor(clip) {
  const k = SAID[clip];
  if (!k) return false;
  if (on !== k) put(k);
  least = 2.2;
  return true;
}
export function signOff() {
  if (on) put('');
  cool = {};
}
let was = '',
  over = '', // the snow he last touched
  since = 0; // how long he has been on something else than the badge says: a strip he is over in a moment is not worth a change
export function signStep(dt) {
  const s = G.skier,
    clear = G.busy || G.home || s.fall || s.lost;
  clock += dt;
  t += dt;
  gone += dt;
  if (clear || !(G.talk || G.show)) {
    if (on) put('');
  } else if ((tick -= dt) <= 0) {
    tick = 0.12;
    const k = s.air ? '' : ahead(s);
    if (k === on) gone = 0;
    else if (k && (cool[k] || 0) < clock && (!on || WORST.indexOf(k) < WORST.indexOf(on))) {
      least = 1.5;
      put(k);
    }
    if (on && gone > 0.35 && t > least) put('');
  }
  // off a bump he is still on what he was on: that starts nothing again
  if (!(s.air || s.fall)) over = under(s);
  const b = over || 'firm';
  since = b === was ? Math.max(0, since - dt) : since + dt; // one step back on the old snow takes that long off it, and does not start it again
  if (b === was || (was && (since < 0.3 || s.air || s.fall))) return;
  since = 0;
  was = b;
  $('snow').className = b;
  $('snow').innerHTML = `${pic(KINDS[b][3])}<span>${KINDS[b][2]}</span>`;
}
