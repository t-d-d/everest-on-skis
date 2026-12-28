// The words and the buttons on the screens.
import { MOUNTAIN, DAY, DESCENTS, dateText } from './day.js';
import { $ } from './dom.js';
import { STARTS, GRADES, EASIEST, nextStage } from './places.js';
import { G, tilt } from './state.js';
import { HDR, choose } from './hdr.js';
import { runsInit } from './rundata.js';
import { begin, map, pause, menu, recover } from './flow.js';
import { nextCam } from './cameras.js';
import { scout } from './shots.js';
import { guard } from './input.js';
import { skis } from './run.js';
import { zoomBy } from './overview.js';
import { radio, snd } from './voice.js';
import { tiltShow, tiltAsk } from './phone.js';
import { toast, hud } from './hud.js';

// what the page does not say itself (tools/pages.mjs), before anything is loaded
export function titles() {
  $('cred').textContent = MOUNTAIN.credits;
  $('usual').hidden = !MOUNTAIN.climb;
  document.body.classList.toggle('tricks', MOUNTAIN.freestyle);
}
export function buttons() {
  descents();
  starts();
  screens();
  help();
  runsInit();
  bright();
  sound();
  fullScreen();
}
// which descent, and what is said about it
function descents() {
  $('blurb').textContent = DAY.blurb;
  $('whose').textContent = DAY.line;
  $('which').hidden = DESCENTS.length < 2;
  $('which').innerHTML = DESCENTS.map(
    d =>
      `<label for="d-${d.k}"><input type="radio" name="which" id="d-${d.k}"${d === DAY ? ' checked' : ''}><span><b>${d.route}</b><i>to ${d.done}</i></span></label>`,
  ).join('');
  for (const d of DESCENTS)
    $('d-' + d.k).onchange = () => {
      $('load').classList.remove('gone');
      $('msg').textContent = 'Next: ' + d.route;
      try {
        sessionStorage.setItem('chosen', '1');
        history.replaceState(null, '', '#' + d.k);
      } catch {
        location.hash = d.k;
      }
      location.reload();
    }; // each day has its own snow, light and ground, so the mountain is made again
  $('day').textContent = `${DAY.line}, ${DAY.when ?? dateText(DAY.date)}.`;
  $('basis').textContent = DAY.basis + '.';
  const f = DAY.film,
    a = $('film').querySelector('a');
  $('film').hidden = !f;
  if (f) {
    a.href = f.at;
    a.textContent = f.name;
    a.title = 'Opens YouTube';
    a.after(` (${f.by})`);
  }
}
// where to start, from the top down. Until he has skied once, the easiest is marked
const SKIED = 'skied';
function starts() {
  const all = STARTS;
  $('picks').classList.toggle('many', all.length > 4);
  $('picks').innerHTML = all
    .map(
      (p, i) =>
        `<button type="button" id="go-${p.k}" data-k="${p.k}"><b>${p.n.split(',')[0]}${i || p.way ? '' : ', full run'}</b><i>${p.way ? '' : p.alt.toLocaleString('en-GB') + ' m'}<span class="grade ${p.grade}">${GRADES[p.grade]}${p.way ? `, ${p.about}` : ''}</span></i></button>`,
    )
    .join('');
  try {
    if (EASIEST !== all[0] && !localStorage.getItem(SKIED)) $('go-' + EASIEST.k).classList.add('first');
  } catch {}
  $('picks').onclick = e => {
    const b = e.target.closest('button');
    if (b && !G.busy) {
      b.blur();
      begin(b.dataset.k);
      try {
        localStorage.setItem(SKIED, '1');
      } catch {}
      document.querySelector('#picks .first')?.classList.remove('first');
    }
  };
}
const click = (i, f) =>
  ($(i).onclick = e => {
    e.currentTarget.blur();
    f();
  });
function screens() {
  click('bcam', nextCam);
  click('bmap', () => map(G.state !== 'map'));
  click('bscout', scout);
  click('bskis', skis);
  click('bpause', () => pause(true));
  click('resume', () => {
    pause(false);
    guard();
  });
  click('tomenu', menu);
  click('again', () => begin(G.from.k));
  click('next', () => begin(nextStage(G.from, G.to).k));
  click('other', menu);
  click('mapback', () => map(false));
  click('zin', () => zoomBy(-0.55));
  click('zout', () => zoomBy(0.55));
  click('unstick', () => {
    pause(false);
    recover();
  });
  const sb = $('bstop');
  sb.onpointerdown = () => (G.stopBtn = true);
  sb.onpointerup = sb.onpointerleave = sb.onpointercancel = () => (G.stopBtn = false);
  click('bradio', () => radio.again(G.skier));
  // what a new player does not need is folded away
  click('bset', () => {
    const open = $('set').hidden;
    $('set').hidden = !open;
    $('bset').setAttribute('aria-expanded', open);
    if (open) $('set').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
  if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch');
  tiltShow();
  $('look').onchange = e => {
    tilt.on = e.target.checked;
    tilt.zero();
    tiltAsk();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && G.state === 'play') pause(true);
  });
}
// full screen, where the browser allows it (not on iPhones, nor inside a page that blocks it); opened from the home screen it already fills the screen
function fullScreen() {
  if (document.fullscreenEnabled && !matchMedia('(display-mode: fullscreen)').matches) {
    const f = document.querySelectorAll('.fs'),
      name = () => f.forEach(b => (b.textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen'));
    f.forEach(b => {
      b.hidden = false;
      b.onclick = () => {
        b.blur();
        (document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen({ navigationUI: 'hide' })
        ).catch(() => toast('This browser would not go full screen'));
      };
    });
    document.addEventListener('fullscreenchange', name);
  }
}
// which kinds of help
// both kinds of help are on until he turns one off, and then it stays as he left it
function help() {
  try {
    const was = localStorage.getItem('help');
    if (was !== null) {
      $('g1').checked = was.includes('radio');
      $('g2').checked = was.includes('path');
    }
  } catch {}
  const set = () => {
    G.talk = $('g1').checked;
    G.show = $('g2').checked;
    if (G.state === 'pause') radio.on = G.talk;
    $('gsay').textContent =
      G.talk && G.show
        ? 'Your crew talk you down, and the way is drawn on the ground.'
        : G.talk
          ? 'Your crew watch from drones and talk you down. Listen, picture it, ski it.'
          : G.show
            ? 'The way is drawn on the ground. Look around and enjoy it.'
            : 'The hard way, for when you know the route. No voice, no markers, no drone, and no line on the map.';
    hud();
  };
  $('g1').onchange = $('g2').onchange = () => {
    set();
    try {
      localStorage.setItem('help', `${G.talk ? 'radio' : ''} ${G.show ? 'path' : ''}`);
    } catch {}
  };
  set();
}
// only where the screen and the browser can both do it
function bright() {
  if (!HDR.able) return;
  const p = document.createElement('div');
  p.className = 'opts';
  p.innerHTML =
    '<label for="hdr"><input type="checkbox" id="hdr"> HDR: brighter than white in the sun (a trial)</label><span id="hdrsay" class="small"></span>';
  $('set').prepend(p);
  $('hdr').checked = HDR.on;
  $('hdr').onchange = e => choose(e.target.checked);
}
function sound() {
  if (radio.failed) {
    const e = document.createElement('p');
    e.className = 'small';
    e.textContent = 'The radio voices could not load in this browser. Captions still work.';
    $('gsay').after(e);
  }
  $('music').oninput = e => {
    snd.setMusic(+e.target.value);
    if (G.state === 'pause') snd.taste(() => G.state === 'pause');
  };
  for (const e of ['pointerup', 'touchend', 'keydown'])
    addEventListener(e, () => G.state !== 'pause' && snd.touched(), { capture: true, passive: true });
  navigator.mediaDevices?.addEventListener?.('devicechange', () => {
    if (snd.on && G.state !== 'pause') snd.moved = true;
  });
}
