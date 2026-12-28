// The figures of the last runs, kept on the phone and copied with a button in the settings: node test/rundata.js
const { serve, browser, offline, ready } = require('./lib'); let bad = 0; const ok = (what, good, more = '') => { console.log(good ? 'ok  ' : 'FAIL', what, more); if (!good) bad = 1; };
(async () => {
  const s = serve(), b = await browser(), c = await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, permissions: ['clipboard-read', 'clipboard-write'] }), p = await c.newPage(); p.on('pageerror', e => ok('no error ' + e.message, false)); await offline(p);
  await p.goto(s.at('bargiel&debug')); await ready(p); await p.evaluate(() => (__g.manual = true)); await p.click('#bset'); ok('nothing to copy before the first run', !(await p.locator('#copyruns').isVisible()));
  // a run of a pretend phone: so many seconds at so many ms a picture, with a fall after half of it
  const ski = (secs, ms, end) => p.evaluate(async ([secs, ms, end]) => {
    const g = __g; await g.begin(g.STARTS[0].k); while (g.busy) await new Promise(r => setTimeout(r, 20)); g.manual = true; g.state = 'play';
    for (let t = 0, fell = 0; t < secs; t += ms / 1000) { g.skier.p.y -= 0.05; if (!fell && t > secs / 2) { fell = 1; g.skier.fall = 1; g.skier.why = 'You caught an edge'; } else if (fell && t > secs / 2 + 2) g.skier.fall = 0; g.clock(ms); }
    end === 'done' ? g.finish() : g.menu();
  }, [secs, ms, end]);
  await ski(400, 20, 'menu'); await p.click('#bset').catch(() => {}); if (!(await p.locator('#copyruns').isVisible())) await p.click('#bset');
  const line = await p.locator('#ran').textContent(); ok('the last run in words', /50 pictures a second on average/.test(line) && /Slowest/.test(line), line);
  if (process.env.SHOT) { await p.locator('#copyruns').scrollIntoViewIfNeeded(); await p.screenshot({ path: process.env.SHOT }); }
  const copy = async () => { await p.click('#copyruns'); await p.waitForFunction(() => /Copied/.test(document.getElementById('copyruns').textContent)); return JSON.parse(await p.evaluate(() => navigator.clipboard.readText())); };
  let d = await copy(), r = d.runs[0]; ok('one run, with where and how it went', d.runs.length === 1 && r.day === 'bargiel' && r.from === 'summit' && r.end === 'left' && Math.abs(r.average - 50) < 1 && r.secs > 390, JSON.stringify({ ...r, parts: r.parts.length }));
  ok('every stretch of it, but never a long list', r.parts.length > 30 && r.parts.length <= 60 && r.parts.every(q => q.length === 8)); ok('the fall, and where', r.falls.length === 1 && r.falls[0][0] === 'You caught an edge' && r.falls[0][1] > 190 && r.falls[0][1] < 215, JSON.stringify(r.falls));
  ok('what it was drawn on', d.chip.length > 3 && d.screen.length === 3 && 'hdr' in r); const keys = JSON.stringify(d).toLowerCase(); ok('nothing that says who he is', !/"(id|name|user|ip|email)"/.test(keys));
  await ski(30, 25, 'done'); await p.evaluate(() => __g.menu()); await p.reload(); await ready(p); await p.click('#bset'); d = await copy(); ok('kept when the page is opened again, the latest first', d.runs.length === 2 && d.runs[0].end === 'finished' && Math.abs(d.runs[0].average - 40) < 1, d.runs.map(r => r.end).join());
  await p.evaluate(() => (__g.manual = true)); for (let i = 0; i < 5; i++) await ski(8, 20, 'menu'); await p.evaluate(() => { const c = navigator.clipboard; c.writeText = () => Promise.reject(new Error('no')); }); if (!(await p.locator('#copyruns').isVisible())) await p.click('#bset'); await p.click('#copyruns'); await p.waitForSelector('#runtext');
  const t = JSON.parse(await p.locator('#runtext').inputValue()); ok('five runs at most, and if copying is refused the text is there to take', t.runs.length === 5, t.runs.length);
  await b.close(); s.close(); process.exit(bad);
})();
