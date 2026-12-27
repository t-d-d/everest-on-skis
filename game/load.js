// Fetches the maps of a mountain and unpacks them. What there is besides the satellite's ground is listed in the mountain's file (measured).
import { T, NEAR, FAR } from './map.js';
import { MOUNTAIN, DAY, GROUND } from './day.js';
import { ridge, lipSink, wall, patchInit } from './measured.js';
import { ribs } from './glacier.js';
import { iceAt, cwmAt } from './cover.js';
import { index, measure } from './lines.js';
import { take } from './pistes.js';

const ASK = { cache: 'no-cache' }; // the browser asks whether the one it has is still right, so that no map is older than the game (start.js)
async function pixels(url, tick) {
  const r = await fetch(url, ASK);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  const b = await r.blob();
  tick(b.size);
  const im = await createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c =
    typeof document === 'undefined'
      ? new OffscreenCanvas(im.width, im.height)
      : Object.assign(document.createElement('canvas'), { width: im.width, height: im.height });
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0);
  return g.getImageData(0, 0, c.width, c.height).data;
}
// the big height grids are stored as the difference from a guess made from the three neighbours before each point (tools/pack.py), which halves the download
function unpack(d, w, k, o) {
  const n = d.length / 4,
    h = new Float32Array(n),
    a = new Uint16Array(w);
  let l = 0,
    c = 0;
  for (let i = 0; i < n; i++) {
    const x = i % w,
      z = d[i * 4] * 256 + d[i * 4 + 1];
    if (!x) l = c = 0;
    const u = a[x];
    a[x] = l + u - c + (z & 1 ? -(z + 1) >> 1 : z >> 1);
    l = a[x];
    c = u;
    h[i] = l / k + o;
  }
  return h;
}

export async function load(tick) {
  const { measured } = MOUNTAIN,
    json = f => fetch(GROUND + f, ASK).then(r => r.json()),
    pic = f => pixels(GROUND + f, tick),
    both = f => Promise.all([pic(f + '.webp'), json(f + '.json')]);
  const patches = measured.patches ? (await json('low.json')).filter(p => !p.on || [].concat(p.on).includes(DAY.k)) : [];
  const [builtUp, ice, nearH, farH, nearM, farM, nearC, nearI, routes, rg, walls, lows, pistes, woods] = await Promise.all([
    MOUNTAIN.built ? json('built.json') : null,
    pixels(new URL('../assets/ice.webp', import.meta.url), tick),
    pic('near_h.webp'),
    pic('far_h.webp'),
    pic('near_m.webp'),
    pic('far_m.webp'),
    pic('near_c.png'),
    pic('near_i.webp'),
    json('routes.json'),
    measured.ridge ? both('ridge') : null,
    Promise.all(measured.walls.map(both)),
    Promise.all(patches.map(l => pic(l.f))),
    MOUNTAIN.pistes ? json('pistes.json') : null,
    MOUNTAIN.woods && (MOUNTAIN.woods.painted || MOUNTAIN.woods.on === DAY.k)
      ? Promise.all([json('trees.json'), fetch(GROUND + 'trees.bin', ASK).then(r => r.arrayBuffer())]).then(([w, bin]) => ({ ...w, bin }))
      : null,
  ]);
  T.ice = unpack(ice, 1024, 100, -16);
  T.near = unpack(nearH, NEAR.n, ...MOUNTAIN.store);
  T.far = unpack(farH, FAR.n, ...MOUNTAIN.store);
  T.nm = nearM; // rock, open sky, brightness, and the snow map (snow.js)
  T.fm = farM; // rock, open sky, trees
  T.nc = nearC; // broken glacier, smooth glacier, wind ridges, crust
  T.ni = nearI; // how sure the satellite is of bare ice
  T.ridge = rg && ridge(...rg);
  T.low = patches.map((l, i) => patchInit(lows[i], l));
  T.walls = walls.map(w => wall(...w));
  if (rg) lipSink(T.ridge);
  T.built = builtUp; // lifts and buildings
  T.woods = woods; // trees
  T.routes = routes;
  routes.forEach(measure);
  T.pistes = pistes?.map(p => ({ ...p, ...routes.find(r => r.name === p.k) })); // the marked pistes, piece by piece
  name();
  index();
  ribs(iceAt, cwmAt);
}
// the line he skis, and the usual climbing route if there is one
function name() {
  const of = n => T.routes.find(r => r.name === n);
  T.road = DAY.road;
  if (T.pistes) take(DAY.places[0].way);
  else T.line = of(DAY.road);
  T.climb = MOUNTAIN.climb ? of(MOUNTAIN.climb.line) : null;
}
// take over what another thread has loaded
export function adopt(d) {
  Object.assign(T, d);
  name();
  index();
}
