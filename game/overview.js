// The view of the whole mountain: the start screen, the map, and the names on it.
import { DAY, MOUNTAIN } from './day.js';
import { V3, cam, setFov } from './render.js';
import { G } from './state.js';
import { clamp, ss } from './math.js';
import { along, base, T } from './core.js';
import { dragging, look, pinchStep } from './input.js';
import { lineS } from './maplines.js';
import { $ } from './dom.js';
import { PLACES, ENDS } from './places.js';

export const VIEW = DAY.view,
  LENS = 42; // degrees
let ov = { a: VIEW.from, el: 0.42, r: 11500, t: 0 }; // where the start screen and the map look from
const MAPC = new V3(...VIEW.map),
  mapC = MAPC.clone();
let zoomTo = 0;
export const mapHome = () => {
  mapC.copy(MAPC);
  zoomTo = 0;
  G.zoom = 1;
};
// f below 1 zooms in, towards the ground at that spot on the screen, or towards the G.skier if there is none
export function mapZoom(f, x, y) {
  const z0 = G.zoom || 1,
    z = clamp(z0 * f, G.state === 'menu' ? 0.5 : 0.1, 1.7);
  f = z / z0;
  G.zoom = z;
  if (G.state === 'menu') return;
  if (f > 1) {
    mapC
      .sub(MAPC)
      .multiplyScalar(z >= 1 ? 0 : (1 - z) / (1 - z0))
      .add(MAPC);
    return;
  }
  let H = null,
    k = f;
  if (x === undefined) {
    H = G.skier.p;
    k = f * f;
  } else {
    const d = new V3((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2, 0.5).unproject(cam).sub(cam.position).normalize(),
      p = new V3();
    for (let t = 80; t < 24000; t *= 1.03) {
      p.copy(cam.position).addScaledVector(d, t);
      if (base(p.x, p.z) > p.y) {
        H = p;
        break;
      }
    }
  }
  if (H) mapC.sub(H).multiplyScalar(k).add(H);
}
let EDGES; // how far the map can be slid
const around = () => {
  const of = k => (T.pistes ?? [T.line]).flatMap(l => l.pts.map(p => p[k]));
  return { x: [Math.min(...of(0)) - 1500, Math.max(...of(0)) + 1500], z: [Math.min(...of(1)) - 1500, Math.max(...of(1)) + 1500] };
};
export function mapSlide(dx, dy) {
  if (G.state === 'menu') return;
  EDGES ??= MOUNTAIN.map ?? around();
  const w = (2 * Math.tan(cam.fov * 0.00873) * cam.position.distanceTo(mapC)) / innerHeight,
    s = Math.sin(ov.a),
    c = Math.cos(ov.a),
    v = (dy * w) / Math.max(0.45, Math.sin(ov.el)),
    h = base(mapC.x, mapC.z),
    k = 1 - Math.min(1, G.zoom);
  mapC.x = clamp(mapC.x - c * dx * w - s * v, ...EDGES.x);
  mapC.z = clamp(mapC.z + s * dx * w - c * v, ...EDGES.z);
  mapC.y += (base(mapC.x, mapC.z) - h) * k;
}
export const zoomBy = n => (zoomTo += n);
export function overview(dt) {
  ov.t += dt;
  if (!dragging()) ov.a += dt * 0.022 * ss(0, 4, ov.t); // it starts to turn gently, as the opening flight ends here at rest
  ov.a -= look.x;
  ov.el = clamp(ov.el + look.y * 0.8, 0.12, 1.25);
  look.x = look.y = 0;
  pinchStep();
  if (Math.abs(zoomTo) > 0.01) {
    const k = zoomTo * (1 - Math.exp(-dt * 7));
    zoomTo -= k;
    mapZoom(Math.exp(k));
  }
  lineS.value = clamp((G.zoom || 1) * 1.25, 0.16, 1.25);
  const c = G.state === 'menu' ? new V3(...VIEW.menu) : mapC,
    r = (G.state === 'menu' ? VIEW.far : VIEW.far + 700) * (G.zoom || 1) * (innerWidth < innerHeight ? 1.35 : 1);
  const wide = G.state === 'menu' && innerWidth > 900;
  cam.position.set(c.x + Math.sin(ov.a) * Math.cos(ov.el) * r, c.y + Math.sin(ov.el) * r, c.z + Math.cos(ov.a) * Math.cos(ov.el) * r);
  cam.position.y = Math.max(cam.position.y, base(cam.position.x, cam.position.z) + 60 + 240 * Math.min(1, G.zoom || 1));
  cam.up.set(0, 1, 0);
  cam.lookAt(c);
  if (wide) cam.rotateY(0.17);
  setFov(LENS, 25);
}
const lab = $('labels'),
  p0 = [];
let labE = [],
  labN = 0;
const seen = v => {
  const c = cam.position,
    L = v.distanceTo(c);
  for (let t = 120; t < L - 60; t += 60 + t * 0.02) {
    const k = 1 - t / L,
      y = v.y + (c.y - v.y) * (1 - k);
    if (base(v.x + (c.x - v.x) * (1 - k), v.z + (c.z - v.z) * (1 - k)) > y + 45) return false;
  }
  return true;
}; // is the mountain in the way? one name is checked each frame
// with marked pistes: each of them by name, half-way down its longest piece, and where they begin and end
let named;
const names = () => {
  const by = {};
  for (const p of T.pistes) if (!(by[p.n]?.len > p.len)) by[p.n] = p;
  return [
    DAY.places[0],
    ...ENDS,
    ...Object.values(by).map(p => {
      const [x, z] = along(p.shown ? p.shown + 200 : p.len / 2, p);
      return { n: p.n, sub: '', x, z };
    }),
  ];
};
export function labels() {
  const on = G.state === 'menu' || G.state === 'map' || G.state === 'scout' || G.state === 'done';
  lab.style.display = on ? '' : 'none';
  if (!on) return;
  const L = [
    ...(T.pistes ? (named ??= names()) : PLACES.filter(p => !p.minor && !p.quiet)),
    ...MOUNTAIN.peaks.filter(p => !p.on || p.on === DAY.k),
  ];
  L.unshift({ n: 'You', x: G.skier.p.x, z: G.skier.p.z, you: 1 });
  if (!labE.length)
    labE = L.map(p => {
      const d = document.createElement('div');
      d.innerHTML = `<b></b><i></i>`;
      d.firstChild.textContent = p.map || p.n;
      d.lastChild.textContent = p.you ? '' : (p.sub ?? p.alt.toLocaleString('en-GB') + ' m');
      if (p.you) d.className = 'you';
      lab.append(d);
      return d;
    });
  const v = new V3(),
    used = [];
  const n0 = labN++ % L.length;
  L.forEach((p, i) => {
    v.set(p.x, base(p.x, p.z) + (p.you ? 5 : 40 * Math.min(1, G.zoom || 1)), p.z);
    if (i === n0 || labN <= L.length) p0[i] = seen(v);
    v.project(cam);
    const x = (v.x * 0.5 + 0.5) * innerWidth;
    let y = (-0.5 * v.y + 0.5) * innerHeight - 12;
    const show = p0[i] && !(p.you && G.state !== 'map') && v.z < 1 && x > 20 && x < innerWidth - 40 && y > 74;
    let n = 0;
    while (used.some(u => Math.abs(u[0] - x) < 96 && Math.abs(u[1] - y) < 34) && n++ < 6) y -= 34;
    if (show) used.push([x, y]);
    labE[i].style.opacity = show ? 1 : 0;
    labE[i].style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`;
  });
}
