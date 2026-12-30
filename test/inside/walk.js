// On foot: his skis come off only when he stands still, and go on his back. He walks over rock that no ski would cross, and up what is too steep for skis. Where it is too steep to stand he slips. Then his skis go on again, and he skis away.
// Run it on every mountain: node test/run.js walk --day <its name>
import { face, go } from './helpers.js';
import { normal } from '/game/core.js';
import { terr } from '/game/tiles.js';

export default async function (g) {
  go(300, false, 1, 0.05);
  g.radio.on = false;
  const s = g.skier,
    o = [],
    V = s.p.constructor,
    say = (text, good) => o.push((good ? 'ok   ' : 'FAILED ') + text);
  const step = (n, keys = {}) => {
    for (let i = 0; i < n && !s.lost; i++) {
      for (const k in g.K) g.K[k] = 0;
      Object.assign(g.K, keys);
      g.busy = false;
      g.sim(0.033);
    }
  };
  const up = { arrowup: 1 },
    at = m => new V().setFromMatrixPosition(m.matrixWorld),
    high = m => at(m).sub(s.p).dot(s.n), // how far above the snow a part of him is
    drawn = () => (s.pose(false), s.g.updateMatrixWorld(true));
  // the shadow of his skis on the snow is where they are
  const shade = () => {
    g.draw(0.001);
    const [a, b] = terr.uniforms.uCap.value.slice(4).map(c => new V(c.x, c.y, c.z)),
      off = [a, b].flatMap(p => s.skis.map(k => k.worldToLocal(p.clone()))).map(p => Math.hypot(p.x, p.y));
    return [Math.max(...off), Math.min(...[a, b].map(p => p.sub(s.p).dot(s.n)))]; // how far from them at most, and how high over the snow
  };
  // a spot near the line that suits, and him on it, facing straight up it
  const line = g.T.line.len;
  const find = (ok, down = false) => {
    for (let d = 20; d < line - 60; d += 12)
      for (const q of [0, 12, -12, 25, -25, 45, -45, 80, -80, 120, -120]) {
        const [x, z] = g.along(d);
        face(x + q, z + q, 0);
        s.step(0.01, { steer: 0 });
        if (s.lost || !ok(s)) continue;
        const a = Math.atan2(s.n.x, -s.n.z);
        face(x + q, z + q, a + (down ? 0 : Math.PI));
        return true;
      }
    return false;
  };
  const off = () => {
    const did = s.swap();
    step(45);
    return did;
  };

  // ground that stays gentle for a while
  const gentle = q => {
    for (let r = 10; r <= 60; r += 10)
      for (let a = 0; a < 6.2; a += 0.52) if (normal(q.p.x + r * Math.cos(a), q.p.z + r * Math.sin(a), 4).y < 0.9) return false;
    return true;
  };
  // off, and on again
  find(q => q.slope > 6 && q.slope < 14 && q.stony < 0.05 && gentle(q), true);
  s.held = false;
  step(60, up);
  say(`not while he skis, at ${s.speed.toFixed(1)} m/s`, !s.swap() && !s.foot);
  step(120, { ' ': 1 });
  say('but once he stands', s.held && off() && s.foot);
  drawn();
  const back = s.skis.map(high),
    boots = s.boots.map(high);
  // how far anything on a ski stands up from it, its curled tip aside
  const tall = Math.max(
    ...s.skis.flatMap(k =>
      k.children.map(m => {
        const p = m.geometry.attributes.position;
        let y = 0;
        for (let i = 0; i < p.count; i++) if (Math.abs(p.getZ(i)) < 0.5) y = Math.max(y, m.position.y + p.getY(i));
        return y;
      }),
    ),
  );
  say(`with nothing of his boots left on them, ${(tall * 100).toFixed(0)} cm high`, tall < 0.12);
  say(`skis on his back, ${back.map(y => y.toFixed(1)).join(' and ')} m up`, Math.min(...back) > 0.9);
  say(`boots on the snow, ${boots.map(y => y.toFixed(2)).join(' and ')} m`, Math.max(...boots.map(Math.abs)) < 0.35);
  const [wide, over] = shade();
  say(
    `their shadow is theirs, ${wide.toFixed(2)} m off at most, and none lies at his boots: ${over.toFixed(2)} m up`,
    wide < 0.35 && over > 0.3,
  );
  let a = s.p.clone();
  step(300, up);
  let far = a.distanceTo(s.p);
  say(`walks ${far.toFixed(0)} m in 10 s${s.why && s.fall ? ', and falls: ' + s.why : ''}`, far > 12 && far < 32 && !s.fall);
  step(20);
  say('and stands as soon as you let go', s.held && s.speed === 0);
  a = s.p.clone();
  step(60);
  say('where he stays', a.distanceTo(s.p) < 0.05);
  s.hop();
  say('no hop on foot', !s.air);
  s.swap();
  step(45);
  drawn();
  const on = s.skis.map(high),
    under = shade();
  say(`and with them on it is under him again, ${under[1].toFixed(2)} m up`, under[0] < 0.35 && under[1] < 0.3);
  say(
    `skis on again, ${on.map(y => y.toFixed(2)).join(' and ')} m up`,
    !s.foot && Math.max(...on.map(Math.abs)) < 0.35 && s.boots.every((b, i) => b.parent === s.skis[i]),
  );
  step(150, up);
  say(`and he skis, ${s.speed.toFixed(1)} m/s`, s.speed > 2.5 || s.fall > 0);

  // it goes on like that, and is no bank he is over in two steps
  const long = q => {
    const l = Math.hypot(q.n.x, q.n.z) || 1;
    const at = d => [q.p.x - (q.n.x / l) * d, q.p.z - (q.n.z / l) * d];
    if ([1.5, 3, 4.5].some(d => normal(...at(d), 1.3).y < 0.65)) return false; // nor does it get too steep to stand
    return g.height(...at(5), 1) - q.p.y > 5 * Math.tan((q.slope - 8) / 57.3);
  };
  // where skis cannot go. The same ground, first on skis and then on foot
  for (const [name, ok] of [
    ['over rock', q => q.rock > 0.85 && q.slope > 27 && q.slope < 38 && long(q)],
    ['up steep snow', q => q.rock < 0.1 && q.slick < 0.2 && q.slope > 43.5 && q.slope < 48 && long(q)],
  ]) {
    if (!find(ok)) {
      o.push(`     ${name}: none here`);
      continue;
    }
    const { x, z } = s.p,
      yaw = s.yaw,
      slope = Math.round(s.slope),
      best = () => {
        const y = s.p.y;
        let top = y;
        for (let i = 0; i < 20 && !s.fall; i++) {
          step(9, up);
          top = Math.max(top, s.p.y);
        }
        return top - y;
      };
    const ski = best();
    s.place(x, z, yaw, true);
    const foot = best();
    say(`${name} of ${slope}°: ${ski.toFixed(1)} m up on skis, ${foot.toFixed(1)} on foot`, foot > 1 && foot > ski + 0.7);
  }
  // too steep to stand
  if (find(q => q.slope > 64 && q.slope < 74)) {
    const y = s.p.y,
      slope = Math.round(s.slope);
    s.place(s.p.x, s.p.z, s.yaw, true);
    step(90, up);
    say(`${slope}°: he slips, ${(y - s.p.y).toFixed(1)} m down`, y - s.p.y > 1 || !!s.lost);
    const { x, z } = s.safe[0];
    s.lost = s.lost || 'a fall';
    s.recover();
    drawn();
    const away = Math.hypot(s.p.x - x, s.p.z - z),
      skis = s.skis.map(high);
    say(
      `and is put back on his feet ${away.toFixed(0)} m from there, skis on his back, ${skis.map(y => y.toFixed(1)).join(' and ')} m up`,
      s.foot && !s.fall && !s.lost && away < 30 && Math.min(...skis) > 0.7,
    );
  } else o.push('     nothing too steep to stand on');
  // and the button
  s.place(s.p.x, s.p.z, 0);
  find(q => q.slope > 6 && q.slope < 14 && q.stony < 0.05 && gentle(q), true);
  const shown = () => getComputedStyle(document.getElementById('bskis')).display !== 'none';
  step(60, { ' ': 1 });
  const words = () => document.getElementById('bskis').getAttribute('aria-label');
  say('a button while he stands: ' + words(), shown() && words() === 'Skis off');
  document.getElementById('bskis').click();
  step(60);
  say('it takes them off, and then says ' + words(), s.foot && shown() && words() === 'Skis on');
  const told = () => (g.frame(0.01), document.getElementById('keys').classList.contains('on'));
  say('how to walk is on the screen', told());
  step(30, up);
  say('and stays while he walks', shown());
  document.getElementById('bskis').click();
  say('and goes as his skis go on', !told());
  step(60);
  step(1, up);
  step(60, up);
  say('gone while he skis', !s.foot && (!shown() || s.speed < 0.8 || !!s.fall));
  return o;
}
