// node test/back.js   the phone's back gesture must not throw you out of the game
const { serve, browser, offline, ready } = require('./lib');
(async () => {
  const site = serve(undefined, { '/before': 'before' });
  const b = await browser(), p = await b.newPage({ viewport: { width: 480, height: 240 }, hasTouch: true }), u = site.url.slice(0, -1); let bad = 0;
  p.on('pageerror', e => { bad++; console.log('ERR', e.message); });
  await offline(p);
  await p.goto(u + '/before'); await p.goto(site.at('debug')); await ready(p); await p.evaluate(() => { __g.scale = .2; __g.resize(); });
  const at = async () => p.url().endsWith('/before') ? 'left' : p.evaluate(() => __g.state), back = async () => { await p.evaluate(() => { history.back(); }).catch(() => { }); await p.waitForTimeout(700); return at(); }, ok = (n, got, want) => { if (got !== want) bad++; console.log(got === want ? 'ok  ' : 'BAD ', n, got); };
  await p.evaluate(() => { document.querySelector('#picks button').click(); }); await p.waitForFunction(() => __g.state === 'play' && !__g.busy, null, { timeout: 40000 });
  ok('one back swipe while skiing', await back(), 'play'); await p.waitForTimeout(2500);
  ok('another, later', await back(), 'play'); ok('a second quick one', await back(), 'pause');
  await p.evaluate(() => document.getElementById('resume').click()); await p.waitForTimeout(2500); ok('resumed, back swipe', await back(), 'play');
  await p.evaluate(() => document.getElementById('bmap').click()); await p.waitForTimeout(300); ok('map open', await at(), 'map'); ok('back from the map', await back(), 'play');
  await p.waitForTimeout(2500); await back(); ok('twice: paused', await back(), 'pause'); ok('back from pause leaves', await back(), 'left');
  console.log(bad ? 'FAILED' : 'passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(e.message); process.exit(1); });
