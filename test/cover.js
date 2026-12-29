// The pictures of a mountain, and its home screen icons: node test/cover.js k2
// One for each descent, for while it loads. The first one's is on the front page too, and in links sent to somebody. Each is the first picture of the opening flight, so that the flight begins in it: from where `cover` says, in the descent's file or else in mountain.js. A few names behind it: only those descents.
// Icons are drawn from its icon.svg. "front" draws just the front page's own icons, from assets/icon.svg
const { ROOT, serve, browser, offline, ready } = require('./lib'), fs = require('fs'), path = require('path'), k = process.argv[2];
(async () => {
  const s = serve(), b = await browser(), m = (await import('../mountains/index.js')).default.find(m => m.k === k), home = path.join(ROOT, m ? 'mountains/' + k : 'assets');
  if (!m && k !== 'front') throw new Error('which mountain?');
  const only = process.argv.slice(3);
  for (const d of m ? m.descents.filter(d => !only.length || only.includes(d.k)) : []) {
    const main = d === m.descents[0], p = await b.newPage({ viewport: { width: 1400, height: 1400 } }); p.on('pageerror', e => console.log('ERROR', e.message)); await offline(p);
    await p.addInitScript(() => { sessionStorage.removeItem('chosen'); const id = setInterval(() => { if (window.__g) { window.__g.manual = true; clearInterval(id); } }, 1); }); await p.goto(s.at(d.k + '&debug')); await ready(p); await p.waitForFunction(() => __g.state === 'wait');
    const [webp, jpg] = await p.evaluate(async () => {
      const g = __g, { flyCam } = await import('/game/fly.js'); g.scale = 1; g.resize(); g.fade = 1;
      flyCam(0); g.settle(60); for (let i = 0; i < 8; i++) { flyCam(0); g.draw(0.001); }
      const v = document.getElementById('view'), c = document.createElement('canvas'), x = c.getContext('2d'), n = v.width, h = (n * 630) / 1200; c.width = c.height = 1400; x.drawImage(v, 0, 0, 1400, 1400); const one = c.toDataURL('image/webp', 0.82);
      c.width = 1200; c.height = 630; x.drawImage(v, 0, n * 0.22, n, h, 0, 0, 1200, 630); return [one, c.toDataURL('image/jpeg', 0.84)];
    });
    for (const [f, data] of main ? [['cover.webp', webp], ['share.jpg', jpg]] : [[d.k + '.webp', webp]]) { fs.writeFileSync(path.join(home, f), Buffer.from(data.split(',')[1], 'base64')); console.log(f, Math.round(fs.statSync(path.join(home, f)).size / 1000) + ' kB'); }
    await p.close();
  }
  for (const n of [180, 192, 512]) { const p = await b.newPage({ viewport: { width: n, height: n } }); await p.setContent(`<body style="margin:0">${fs.readFileSync(path.join(home, 'icon.svg'), 'utf8').replace('<svg', `<svg width="${n}" height="${n}" style="display:block"`)}`); await p.screenshot({ path: path.join(home, `icon-${n}.png`) }); }
  await b.close(); s.close(); process.exit(0);
})().catch(e => { console.log(e.message); process.exit(1); });
