// Runs the scripts of test/inside in the game, several at once, and prints what each of them says.
//   node test/run.js                          all of them, on every descent
//   node test/run.js --day bargiel2018        what a new descent has to pass
//   node test/run.js soft ice                 some
//   node test/run.js ice --day morrison       on another descent
//   node test/run.js own M=path               with a value for the script
//   node test/run.js flow --png shots         and a picture of how each ended
// Chance is the same each time, so two copies of the game can be compared: ROOT=another/copy node test/run.js soft
const fs = require('fs'), path = require('path');
const { serve, browser, offline, ready } = require('./lib');

const args = process.argv.slice(2), names = [], values = {}, opt = { day: '', png: '', at: 4, limit: 110 };
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[++i];
  else if (args[i].includes('=')) { const [k, v] = args[i].split('='); values[k] = /^(true|false|[\d.]+)$/.test(v) ? JSON.parse(v) : v; }
  else names.push(args[i]);
}
// with no names: everything on the first descent, and on each of the others what depends on its ground, its snow and its places
const EACH = ['down', 'starts', 'seen', 'ice', 'crust', 'soft', 'drone', 'torch', 'gravity', 'signs', 'play', 'walk', 'cracks'];
const PLAY = 'brevent', ONLY = { tricks: PLAY, backwards: PLAY, surprise: PLAY, built: PLAY, net: PLAY, woods: PLAY, railway: 'llanberis', walls: 'snowdonranger', water: 'snowdonranger', valley: 'snowdonranger' }; // these need a mountain that has it
async function everything() {
  const [first, ...others] = (await import('../mountains/index.js')).default.flatMap(m => m.descents.map(d => d.k)), all = fs.readdirSync(path.join(__dirname, 'inside')).map(f => f.replace('.js', '')).filter(n => n !== 'helpers');
  return [...others.flatMap(d => EACH.map(n => [n, d])), ...all.map(n => [n, ONLY[n] ?? first])];
}

function start() {
  const id = setInterval(() => { if (window.__g) { window.__g.manual = true; clearInterval(id); } }, 1);
  let sd = 12345; Math.random = () => (sd = (sd * 16807) % 2147483647) / 2147483647; window.__seed = v => (sd = v, window.__g?.setOff(v)); // the game's own dice too
}
async function one([name, day], site) {
  const t = Date.now(), out = [], b = await browser(), p = await b.newPage({ viewport: { width: 160, height: 120 } }); let bad = false;
  if (opt.png) await p.setViewportSize({ width: 960, height: 540 });
  const stop = setTimeout(() => { bad = true; out.push('took too long'); b.close(); }, opt.limit * 1000);
  p.on('pageerror', e => { bad = true; out.push('ERROR ' + e.message + ' ' + ((e.stack || '').split('\n')[1] || '')); });
  p.on('console', m => { if (m.type() === 'error' && /Shader/.test(m.text())) { bad = true; out.push('NOT DRAWN ' + m.text().slice(0, 500)); } }); // without this a mistake in what the graphics card runs leaves the ground out, and every test still passes
  try {
    await offline(p); await p.addInitScript(start); await p.goto(site.at((day || 'any') + '&debug')); await ready(p);
    const r = await p.evaluate(async ([n, v]) => (await import(`/test/inside/${n}.js`)).default(window.__g, v), [name, values]);
    if (/FAILED/.test(JSON.stringify(r))) bad = true;
    if (r !== undefined) out.push(typeof r === 'string' ? r : JSON.stringify(r).replace(/","/g, '"\n"').replace(/\},\{/g, '}\n{'));
    if (opt.png) { fs.mkdirSync(opt.png, { recursive: true }); await p.screenshot({ path: path.join(opt.png, `${name}${day && '-' + day}.png`) }); }
  } catch (e) { if (!bad) out.push('ERROR ' + e.message.slice(0, 600)); bad = true; }
  clearTimeout(stop); await b.close().catch(() => {});
  console.log(`== ${name}${day && ' on ' + day}${bad ? '  FAILED' : ''}  (${Math.round((Date.now() - t) / 1000)} s)\n${out.join('\n')}`); return bad;
}
(async () => {
  const site = serve(), left = !names.length && !opt.day ? await everything() : (names.length ? names : EACH).map(n => [n, opt.day || (ONLY[n] ?? '')]); let bad = 0;
  await Promise.all(Array.from({ length: +opt.at }, async () => { while (left.length) if (await one(left.shift(), site)) bad++; }));
  site.close(); console.log(bad ? bad + ' failed' : 'all ran'); process.exit(bad ? 1 : 0);
})();
