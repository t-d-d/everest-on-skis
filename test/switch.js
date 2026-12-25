// choosing the other descent on the start screen makes the mountain again for that day, both ways, and back still leaves the page
const { serve, browser, offline } = require('./lib'); let bad = 0; const ok = (m, v) => { console.log(v ? 'ok  ' : 'BAD ', m); if (!v) bad = 1; };
(async () => { const site = serve(), url = site.url;
  const b = await browser(), p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', e => ok(e.message, false)); await offline(p);
  const up = () => p.waitForFunction(() => document.getElementById('load').classList.contains('gone') && document.querySelectorAll('#picks button').length, null, { timeout: 60000 }), see = () => p.evaluate(() => [location.hash, document.getElementById('day').textContent, document.getElementById('whose').textContent, document.querySelectorAll('#picks button').length, document.querySelector('#which input:checked')?.id].join(' | '));
  await p.goto(url); await up(); let s = await see(); ok(s, /Bargiel/.test(s) && /d-bargiel/.test(s));
  await p.click('label[for=d-morrison]'); await p.waitForFunction(() => location.hash === '#morrison'); await p.waitForTimeout(1500); await up(); s = await see(); ok(s, /Morrison/.test(s) && /d-morrison/.test(s)); if (process.argv[2]) { await p.waitForTimeout(3000); await p.screenshot({ path: process.argv[2] }); }
  await p.click('label[for=d-bargiel]'); await p.waitForFunction(() => location.hash === '#bargiel'); await p.waitForTimeout(1500); await up(); s = await see(); ok(s, /Bargiel/.test(s) && /d-bargiel/.test(s));
  console.log(bad ? 'FAILED' : 'passed'); await b.close(); site.close(); process.exit(bad); })();
