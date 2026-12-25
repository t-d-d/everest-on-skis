// set M to own, radio, path or both first; the hard way gives nothing away; the others still do

import { start } from './helpers.js';

export default async function (g, { M = 'own' }) {
  const out = {},
    s = g.skier,
    vis = i => getComputedStyle(document.getElementById(i)).display !== 'none';
  for (const k of [M]) {
    for (const [id, on] of [
      ['g1', /radio|both/.test(M)],
      ['g2', /path|both/.test(M)],
    ]) {
      const e = document.getElementById(id);
      if (e.checked !== on) e.click();
    }
    const menuLine = g.routeM[0].visible;
    await g.begin(start('balcony'));
    for (let i = 0; i < 90; i++) g.sim(0.033);
    for (let i = 0; i < 3; i++) g.frame(0.05);
    const o = {
      guide: document.body.dataset.guide,
      menuLine,
      radioCalls: (g.radio.log || []).length,
      radioOn: g.radio.on,
      wands: g.wandM[0].visible,
      boots: g.boots.visible,
      lineText: document.getElementById('line').textContent,
      sayAgain: vis('bradio'),
      scoutBtn: vis('bscout'),
    };
    g.map(true);
    o.mapLine = g.routeM[0].visible;
    o.state = g.state;
    g.map(false);
    g.scout();
    o.scouts = g.state === 'scout';
    g.state = 'play';
    out[k] = o;
    g.menu();
  }
  return out;
}
