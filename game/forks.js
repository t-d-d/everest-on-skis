// What he is told about the marked pistes: the name of the one he is on, and where two part a sign over each branch, in its colour.
import * as THREE from 'three';
import { G } from './state.js';
import { scene } from './render.js';
import { T, along, height, progress } from './core.js';
import { TONE, fork, wild } from './pistes.js';
import { GRADES } from './places.js';
import { note } from './hud.js';
import { clamp, ss } from './math.js';
import { $ } from './dom.js';

let was = '';
// p: the piece he is on, or nothing if he is off the pistes
export function pisteShow(p) {
  const n = p ? p.n : 'Off piste';
  if (n === was) return;
  const on = was && p && G.stats.t0 > 5 && !G.arr;
  was = n;
  $('place').innerHTML = `<span class="grade ${p?.grade ?? 'none'}"></span>`;
  $('place').firstChild.textContent = n;
  if (on) note(n, GRADES[p.grade] + (wild(p) ? '' : ' piste'), 3000);
}

const PLATES = {}, // one picture for each name
  FAR = 38; // metres down each branch
function plate(p) {
  const words = p.to ?? p.n,
    colour = '#' + new THREE.Color(TONE[p.to && !p.next.length ? 'green' : p.to ? 'black' : p.grade]).getHexString();
  return (PLATES[words + colour] ??= (() => {
    const c = Object.assign(document.createElement('canvas'), { width: 512, height: 128 }),
      g = c.getContext('2d'),
      font = '600 62px Inter, system-ui, sans-serif';
    g.font = font;
    const w = Math.min(500, g.measureText(words).width + 56);
    g.fillStyle = colour;
    g.strokeStyle = '#fff';
    g.lineWidth = 6;
    g.beginPath();
    g.roundRect(256 - w / 2, 14, w, 100, 16);
    g.fill();
    g.stroke();
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(words, 256, 67, w - 30);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })());
}
const make = () => {
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }),
  );
  s.renderOrder = 20;
  s.visible = false;
  scene.add(s);
  return s;
};
let signs;
// where he is asked to choose, if that is near: what fork() says, and how clearly to show it. path.js draws the ways
export let choice = null;
let tick = 0;
export function forkStep(dt) {
  if (!T.way) return;
  signs ??= [make(), make()];
  const s = G.skier,
    up = (G.show || G.talk) && ['play', 'pause'].includes(G.state) && !s.fall && !s.lost && !G.arr;
  if ((tick -= dt) <= 0) {
    tick = 0.1;
    const { d, off } = progress(s.p.x, s.p.z),
      f = up && off < 60 ? fork(d) : null;
    choice = f && { ...f, clear: ss(260, 200, f.at - d) * ss(-70, -35, f.at - d) };
  }
  [choice?.main, choice?.other].forEach((p, i) => {
    const m = signs[i];
    m.visible = up && !!choice;
    if (!m.visible) return;
    const [x, z] = along(Math.min(FAR, p.len * 0.5), p),
      y = height(x, z, 4),
      far = Math.hypot(x - s.p.x, z - s.p.z),
      big = clamp(far * 0.21, 6, 34);
    m.material.map !== plate(p) && ((m.material.map = plate(p)), (m.material.needsUpdate = true));
    m.material.opacity = choice.clear;
    m.scale.set(big, big / 4, 1);
    m.position.set(x, y + 2.2 + big * 0.12, z);
  });
}
