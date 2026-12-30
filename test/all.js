// Every check there is, a few at a time: node test/all.js. About ten minutes on four cores. The quick ones come first
const { spawn } = require('child_process'), path = require('path');
const FIRST = [['rules.mjs'], ['again.mjs'], ['snow.mjs'], ['view.mjs']], REST = [['playing.js', 'brevent'], ...['pin', 'back', 'menu', 'map', 'settings', 'touch', 'playing', 'home', 'switch', 'install', 'opening', 'hdr', 'speedtest', 'rundata'].map(n => [n + '.js'])];
const run = job => new Promise(done => {
  const t = Date.now(), p = spawn('node', [path.join(__dirname, job[0]), ...(job[0] === 'playing.js' ? [] : job.slice(1))], { env: { ...process.env, ...(job[0] === 'playing.js' && job[1] ? { DAY: job[1] } : {}) } }); let out = '';
  for (const s of [p.stdout, p.stderr]) s.on('data', d => (out += d));
  p.on('close', code => { console.log(`${code ? 'FAILED' : 'ok    '} ${job.join(' ')}  (${Math.round((Date.now() - t) / 1000)} s)`); if (code) console.log(job[0] === 'run.js' ? out.split(/^(?=== )/m).filter(b => /^== .* {2}FAILED/.test(b)).join('') : out.split('\n').filter(l => !/^ok/.test(l)).join('\n')); done(code ? 1 : 0); });
});
(async () => {
  let bad = 0; for (const j of FIRST) bad += await run(j);
  const left = [...REST]; await Promise.all([1, 2].map(async () => { while (left.length) bad += await run(left.shift()); }));
  bad += await run(['run.js', '--at', '3']);
  console.log(bad ? 'something failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
