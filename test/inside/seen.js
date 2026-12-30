// Can the player see him? He is painted one flat colour, his skis another, and drawn twice from the camera of the game: with nothing in front of him, and as he really is. What is missing the second time is hidden,
// whatever hides him: snow drawn too high, snow he stands too deep in, a tent, a hump before the camera. At every start, and here and there all the way down.
import * as THREE from 'three';
import { R, scene, cam } from '/game/render.js';
import { settle } from '/game/tiles.js';
import { low } from '/game/snowfall.js';
import { face } from './helpers.js';

export default async function (g, { every = 300, w = 160, only = '' } = {}) {
  const t0 = performance.now(),
    o = [],
    s = g.skier,
    W = w,
    H = w * 1.5,
    ok = (good, t) => o.push((good ? '' : 'FAILED ') + t),
    rt = new THREE.WebGLRenderTarget(W, H),
    px = new Uint8Array(W * H * 4),
    paint = hex => new THREE.MeshBasicMaterial({ color: hex, fog: false, toneMapped: false, side: THREE.DoubleSide }),
    body = paint(0xff00ff),
    skis = paint(0x00ff00);
  // how many points of each colour there are in the picture
  const count = open => {
    for (const m of [body, skis]) {
      m.depthTest = !open;
      m.transparent = open; // drawn last
    }
    R.setRenderTarget(rt);
    R.clear();
    R.render(scene, cam);
    R.readRenderTargetPixels(rt, 0, 0, W, H, px);
    R.setRenderTarget(null);
    let b = 0,
      k = 0;
    for (let i = 0; i < px.length; i += 4) {
      if (px[i] > 150 && px[i + 2] > 150 && px[i + 1] < 90) b++;
      if (px[i + 1] > 150 && px[i] < 90 && px[i + 2] < 90) k++;
    }
    return [b, k];
  };
  const look = () => {
    const was = s.skin.map(m => [m, m.material, m.renderOrder]);
    for (const m of s.skin) {
      const ski = !!m.material.map; // only the skis have a picture on them
      m.material = ski ? skis : body;
      m.renderOrder = ski ? 98 : 99; // his boots and legs in front of his skis
    }
    low.visible = false; // grains blowing past are thin and seen through: they tint him, and hide nothing
    const all = count(true),
      seen = count(false);
    low.visible = true;
    for (const [m, a, r] of was) [m.material, m.renderOrder] = [a, r];
    return [seen[0] / all[0], seen[1] / Math.max(1, all[1]), all[0]];
  };
  g.scale = 0.1; // only the two pictures above count
  g.resize();
  const still = () => {
    for (let i = 0; i < 12; i++) g.sim(0.03);
    settle(60);
    g.draw(0.001);
  };
  const pc = v => Math.round(v * 100) + '%';
  g.cam = 1;
  for (const p of g.STARTS.filter(q => !only || q.k === only)) {
    await g.begin(p.k);
    still();
    const [b, k, n] = look();
    // on foot his own skis, on his back, are in front of some of him
    ok(n > w / 2 && b > (p.foot ? 0.8 : 0.9) && k > 0.6, `${p.n}: ${pc(b)} of him in sight, and ${pc(k)} of his skis`);
  }
  o.push(Math.round((performance.now() - t0) / 1000) + ' s');
  if (only) return o.join('\n');
  const bad = [];
  let worst = 1,
    n = 0;
  for (let d = 60; d < g.T.line.len - 60; d += every) {
    const a = g.along(d),
      b = g.along(d + 12);
    g.busy = true; // no rope, no end of the stage
    face(a[0], a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1])));
    g.camSnap();
    still();
    const [v] = look();
    n++;
    worst = Math.min(worst, v);
    if (v < 0.75) bad.push(`${d} m (${pc(v)})`);
  }
  ok(
    !bad.length,
    `at ${n} places down the line at least ${pc(worst)} of him is in sight${bad.length ? ', too little at ' + bad.join(', ') : ''}`,
  );
  o.push(Math.round((performance.now() - t0) / 1000) + ' s');
  return o.join('\n');
}
