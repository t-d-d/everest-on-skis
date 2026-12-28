// The speed test that a phone can run (game/speedtest.js) runs to its end and measures every part: node test/speedtest.js [descent] [width] [hdr]
const L = require('./lib'), day = process.argv[2] || 'bargiel', w = +(process.argv[3] || 90), hdr = process.argv[4];
(async () => {
  const s = L.serve(), b = await L.browser(...(hdr ? L.WEBGPU : [])), p = await b.newPage({ viewport: { width: w, height: Math.round(w * 2.2) }, hasTouch: true, isMobile: true }), errors = []; p.on('pageerror', e => errors.push(e.message)); await L.offline(p); await p.addInitScript(() => { window.quick = 1; }); if (hdr) { await p.addInitScript(L.pretend); await p.addInitScript(() => (localStorage.hdr = '1')); }
  await p.goto(s.at(day + '&speed')); await L.ready(p); let bad = 0; const ok = (what, yes, more = '') => { console.log(yes ? 'ok  ' : 'FAIL', what, more); if (!yes) bad++; };
  await p.waitForSelector('#speedtest[data-done]', { timeout: 100000 }).catch(() => {}); const t = await p.locator('#speedtest').textContent(); console.log(t);
  const rows = t.split('\n').filter(l => /^ *[\d.]+ +[\d.]+ {2}\S/.test(l)), n = rows.map(l => l.trim().split(/\s+/).slice(0, 2).map(Number)); ok('it ends, and has a time for every part', /Done/.test(t) && rows.length >= 10 && n.flat().every(v => v > 0), rows.length + ' parts');
  ok('a phone reads the ground 2 deep', /not 2/.test(t)); const of = k => n[rows.findIndex(l => l.includes(k))]?.[0]; ok('leaving the ground out is quicker, and so is half the size', of('No ground') < of('Without HDR') && of('50%') < of('Without HDR')); if (hdr) ok('HDR is timed with and without', /With HDR/.test(t) && /Skiing, HDR on/.test(t) && /  HDR off/.test(t)); ok('skiing is timed with one thing left out at a time', ['75% size', 'his eye', 'no path', 'no blur', 'no buttons', 'first again'].every(k => new RegExp('\\d a second, game [\\d.]+ ms +.*' + k).test(t))); ok('no errors', !errors.length, errors.join(' '));
  await b.close(); s.close(); process.exit(bad ? 1 : 0);
})();
