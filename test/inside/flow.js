import { run } from './helpers.js';

export default async function (g) {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const tick = async n => {
    for (let i = 0; i < n; i++) {
      g.sim(0.033);
      if (i % 30 == 0) await sleep(1);
    }
  };
  const L = [];
  await g.begin('summit');
  await sleep(100);
  L.push(['start', g.state, document.body.dataset.state, g.radio.log?.join(' '), g.skier.p.y | 0]);
  await g.begin('col');
  L.push(['col', g.state, g.hours]);
  const P = g.PLACES[6];
  g.skier.place(P.x + 60, P.z + 10, 0);
  await tick(12);
  L.push(['night?', g.busy, g.morning]);
  await sleep(9500);
  L.push(['morning', g.busy, g.morning, g.hours, g.state, document.getElementById('nh').textContent]);
  g.skier.lost = 'test';
  await tick(2);
  await sleep(4200);
  L.push(['rescued', g.skier.lost, g.stats.falls, g.busy]);
  g.radio.again(g.skier);
  await tick(5);
  L.push(['again', document.getElementById('cap').textContent]);
  g.scout();
  L.push(['scout', g.state]);
  g.state = 'play';
  g.map(true);
  L.push(['map', document.body.dataset.state]);
  g.map(false);
  const Q = g.PLACES[9];
  g.skier.place(Q.tx - Q.ux * 5, Q.tz - Q.uz * 5, 0);
  await tick(12);
  L.push(['welcome', g.home > 0, g.state]);
  for (let i = 0; i < 300 && !g.busy; i++) g.sim(0.05);
  await sleep(2600);
  L.push(['finish', g.state, document.getElementById('stats').innerText.replace(/\n/g, ' ')]);
  run(1);
  return L;
}
