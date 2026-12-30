// A fingerprint of the whole game, for changes that must not change anything: a refactor, a new mountain, a new setting.
//   node test/pin.js [descent…]          compare with test/pin.json, and say what differs
//   node test/pin.js record [descent…]   after a change that was meant: write the new fingerprint
//   PICS=folder node test/pin.js …       also save pictures, to compare with those of another copy (ROOT=its folder)
// It covers: every map of the ground, what thousands of places ski like, runs with the same steering, everything that stands on the mountain, and the words on the start screen.
const fs = require('fs'), path = require('path'), { ROOT, serve, browser, offline, ready } = require('./lib.js');
const args = process.argv.slice(2), record = args[0] === 'record', file = path.join(__dirname, 'pin.json'), days = args.filter(a => a !== 'record');

// by chance, but the same chance every time
const seeded = () => {
  let n = 12345;
  const own = Math.random; Error.stackTraceLimit = 6; // three.js draws a number for the name of every object it makes: from its own chances, or one more object on the mountain would change every fall after it
  Math.random = () => /generateUUID/.test(new Error().stack) ? own() : (n = (n * 16807) % 2147483647) / 2147483647;
  window.__seed = v => (n = v, window.__g?.setOff(v)); // the game's own dice too
  const id = setInterval(() => { if (window.__g) { window.__g.manual = true; clearInterval(id); } }, 1);
};

async function measure([pics, engine]) {
  const g = window.__g, core = await import(engine), T = g.T, out = {};
  const hash = a => { // of any list of numbers, to a hundredth
    let h = 2166136261;
    const bytes = ArrayBuffer.isView(a) && a.BYTES_PER_ELEMENT === 1;
    for (let i = 0; i < a.length; i++) { h ^= bytes ? a[i] : Math.round(a[i] * 100) | 0; h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(16);
  };
  const S = g.skier, scene = g.crew.scene;

  // the maps
  for (const k of ['near', 'far', 'nm', 'fm', 'nc', 'ice', 'rib', 'detail']) if (T[k]) out['map ' + k] = hash(T[k]);
  if (T.ridge) for (const k of ['dl', 'rk', 'cv', 'sink', 'own']) out['ridge ' + k] = hash(T.ridge[k]);
  (T.walls || []).forEach((w, i) => (out['wall ' + i] = ['p', 'rock', 'hol', 'on'].map(k => hash(w[k])).join(' ')));
  T.low.forEach((l, i) => (out['patch ' + i] = ['dl', 'rk', 'own'].map(k => hash(l[k])).join(' ')));
  for (const r of T.routes) out['line ' + r.name] = r.pts.length + ' points, ' + r.len.toFixed(2) + ' m, ' + hash(r.pts.flat());

  // what places are like, spread over the map and close along the line
  let n = 1; const rnd = () => (n = (n * 48271) % 2147483647) / 2147483647, spots = [];
  for (let i = 0; i < 6000; i++) spots.push([(rnd() - .5) * 17000, (rnd() - .5) * 17000]);
  for (let d = 0; d < T.line.len; d += 3) { const [x, z] = g.along(d); spots.push([x + (rnd() - .5) * 60, z + (rnd() - .5) * 60]); }
  const each = f => hash(spots.map(([x, z]) => f(x, z)));
  for (const q of [0, 1, 4, 16, 64]) out['height ' + q] = each((x, z) => core.height(x, z, q));
  out.crevasses = each((x, z) => (core.height(x, z), core.out.carve * 100));
  for (const k of ['rockAt', 'iceAt', 'cwmAt', 'softAt', 'slickAt', 'crustAt', 'bumpAt', 'routeDist', 'ridgeRock', 'hollowAt', 'sinkAt', 'carvedAt']) out[k] = each((x, z) => core[k](x, z) * 100);
  out.hudAlt = hash([4000, 5250, 5300, 6000, 7000, 8000, 8849].map(core.hudAlt));
  out.sun = hash(Array.from({ length: 24 }, (_, h) => core.sunDir(h)).flat().map(v => v * 100));

  // everything that stands on the mountain
  const things = {};
  scene.updateMatrixWorld(true);
  scene.traverse(o => {
    if (!o.geometry) return;
    const p = o.geometry.attributes.position; if (!p || p.usage === 35048) return;
    // loose snow starts at random places, so it is only counted
    let h = o.isPoints ? 'n' + p.count : hash([...p.array.subarray(0, 6000), p.count, ...o.matrixWorld.elements]); if (o.instanceMatrix) h += '.' + hash(o.instanceMatrix.array);
    const k = o.type + ' ' + (o.name || '-'); (things[k] ??= []).push(h);
  });
  for (const k in things) out['things: ' + k] = things[k].length + ' ' + hash(things[k].sort().join('').split('').map(c => c.charCodeAt(0)));
  out.people = g.crew.list.length + ' ' + hash(g.crew.list.flatMap(p => [p.x ?? 0, p.z ?? 0, p.d0 ?? 0, p.v, p.face ?? 0]));

  // words
  out.menu = document.getElementById('menu').innerText.replace(/\s+/g, ' ').slice(0, 900);
  out.places = JSON.stringify(g.PLACES.map(p => [p.k, p.n, p.alt, Math.round(p.d * 10) / 10, p.say]));

  // runs, with the same steering each time
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), shot = async name => {
    const c = document.getElementById('view'), k = document.createElement('canvas'); k.width = c.width; k.height = c.height;
    g.fade = 1; g.settle(60); for (let i = 0; i < 4; i++) { g.frame(.016); g.settle(60); }
    k.getContext('2d').drawImage(c, 0, 0); await window.__save(name, k.toDataURL('image/png'));
  };
  const starts = [...document.querySelectorAll('#picks button')].map(b => b.dataset.k); g.shots = false;
  if (pics) { for (let i = 0; i < 4; i++) g.frame(.016); await shot('menu'); }
  for (const [i, k] of starts.entries()) {
    while (g.busy) await new Promise(r => setTimeout(r, 100));
    g.skier.lost = null; window.__seed(100 + i); await g.begin(k); window.__seed(200 + i); g.setCam(i % 4); const o = [], s = S; let far = 0;
    for (let t = 0; t < 1100; t++) {
      const pr = g.progress(s.p.x, s.p.z), a = g.along(pr.d + 14 + s.speed * 1.3), e = wrap(Math.atan2(a[0] - s.p.x, -(a[1] - s.p.z)) - s.yaw), wild = t > 950; // follows the line, and thrashes about at the end
      for (const q in g.K) g.K[q] = 0;
      if (wild) g.K[t % 60 > 30 ? 'arrowright' : 'arrowleft'] = 1; else if (e > .07) g.K.arrowright = 1; else if (e < -.07) g.K.arrowleft = 1;
      if (Math.abs(e) < 1) g.K[s.speed > (s.slope > 38 ? 7 : 10) ? 'arrowdown' : 'arrowup'] = 1;
      if (t % 400 > 385) g.K[' '] = 1;
      if (g.busy) break;
      g.sim(.033); far = Math.max(far, pr.d); if (t % 50 === 0) o.push(s.p.x, s.p.y, s.p.z, s.yaw, s.speed, s.soft * 10, g.bank * 10, g.hours);
      if (pics && t % 500 === 250) await shot(`${k}-${t}`);
    }
    for (const q in g.K) g.K[q] = 0;
    out['run from ' + k] = Math.round(far) + ' m, radio: ' + (g.radio.log || []).splice(0).join(' ') + ', ' + hash(o);
  }
  return out;
}

(async () => {
  const site = serve(), b = await browser(), engine = fs.existsSync(path.join(ROOT, 'game')) ? '/game/core.js' : '/core.js';
  const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}; let bad = 0;
  await Promise.all((days.length ? days : ['bargiel', 'morrison']).map(async day => {
    const p = await b.newPage({ viewport: { width: 480, height: 270 } }), pics = process.env.PICS;
    p.on('pageerror', e => { console.log(day, 'ERROR', e.message, (e.stack || '').split('\n')[1]); process.exit(1); }); await offline(p); await p.addInitScript(seeded);
    await p.exposeFunction('__save', (n, url) => { fs.mkdirSync(pics, { recursive: true }); fs.writeFileSync(path.join(pics, `${day}-${n}.png`), Buffer.from(url.split(',')[1], 'base64')); });
    await p.goto(site.at(day)); await ready(p); const now = await p.evaluate(measure, [!!pics, engine]);
    if (record) old[day] = now;
    else for (const k of new Set([...Object.keys(now), ...Object.keys(old[day] || {})])) if (now[k] !== old[day]?.[k] && !(pics && k.startsWith('run '))) { // he skis on a little while his picture is taken, so with pictures the runs come out otherwise
      bad++; console.log(`${day}: ${k}\n   was ${old[day]?.[k]}\n   now ${now[k]}`); }
    console.log(day, Object.keys(now).length, 'things measured');
  }));
  if (record) fs.writeFileSync(file, JSON.stringify(old, null, 1) + '\n');
  console.log(record ? 'recorded' : bad ? 'DIFFERENT' : 'the same'); await b.close(); site.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAILED', e.message); process.exit(1); });
