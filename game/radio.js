// The crew on the radio: works out what a spotter with a drone would tell the skier, and says it.
// "Skier's left/right" always means facing down the hill. On flat ground calls use the clock, 12 = ski tips.
import { fork, on } from './pistes.js';
import { T, along, progress, height, out, rockAt, normal, softAt, slickAt, crustAt } from './core.js';
import { wrap } from './math.js';
import { DAY, MOUNTAIN } from './day.js';
export class Radio {
  // show(text) puts up a caption. sign(clip) says whether a coloured sign stands for it instead
  constructor(snd, show, sign = () => false) {
    this.sign = sign;
    this.snd = snd;
    this.show = show;
    this.q = [];
    this.busy = 0;
    this.on = true;
    this.reset();
  }
  async load() {
    const all = [];
    // what is said anywhere, and what is said at the places of this mountain (tools/say.py)
    await Promise.all(
      ['../assets/', `../mountains/${MOUNTAIN.k}/`]
        .map(f => new URL(f, import.meta.url))
        .map(async (from, i) => {
          all[i] = {};
          const [j, b] = await Promise.all([
            fetch(from + 'radio.json', { cache: 'no-cache' }).then(r => r.json()),
            fetch(from + 'radio.mp3', { cache: 'no-cache' }).then(r => r.arrayBuffer()),
          ]);
          let buf;
          try {
            buf = await new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 44100).decodeAudioData(b);
          } catch (e) {
            this.failed = true;
            console.error('radio clips did not decode', e);
          }
          for (const k in j) all[i][k] = [...j[k], buf];
        }),
    );
    this.ix = Object.assign({}, ...all); // the mountain's own words count for more
  }
  reset() {
    this.stop();
    this.t = 0;
    this.last = 0;
    this.cls = '';
    this.cool = {};
    this.foggy = false;
    this.offT = 0;
    this.praise = 25;
  }
  chain() {
    const c = this.snd.c;
    if (!c || this.ic === c) return;
    this.ic = c;
    const hp = c.createBiquadFilter(),
      lp = c.createBiquadFilter(),
      pk = c.createBiquadFilter(),
      sh = c.createWaveShaper(),
      g = c.createGain();
    hp.type = 'highpass';
    hp.frequency.value = 420;
    lp.type = 'lowpass';
    lp.frequency.value = 3100;
    pk.type = 'peaking';
    pk.frequency.value = 1700;
    pk.gain.value = 6;
    const k = new Float32Array(513);
    for (let i = 0; i < 513; i++) {
      const x = i / 256 - 1;
      k[i] = Math.tanh(x * 2.6) * 0.8;
    }
    sh.curve = k;
    g.gain.value = 1;
    hp.connect(sh);
    sh.connect(pk);
    pk.connect(lp);
    lp.connect(g);
    g.connect(this.snd.vox);
    this.inp = hp;
  }
  squelch(t, d, v) {
    const c = this.snd.c,
      s = c.createBufferSource(),
      g = c.createGain();
    s.buffer = this.snd.nb;
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + d);
    s.connect(g);
    g.connect(this.inp);
    s.start(t, Math.random() * 3, d);
  }
  stop() {
    this.rem = 0;
    this.hide = 0;
    this.q = [];
    this.busy = 0;
    this.src?.forEach(s => {
      try {
        s.stop();
      } catch {}
    });
    this.src = [];
    this.show('');
    this.snd.duck?.(false);
  }
  say(ids, urgent) {
    if (!this.on || !this.ix) return;
    if (urgent) this.stop();
    else if (this.busy || this.q.length) return;
    this.q = ids.filter(i => this.ix[i]);
    this.next(true);
  }
  // what the crew says as he reaches a place: the `radio` of that place in the descent's file
  place(p) {
    this.say([`${DAY.k}.${p.k}`], true);
  }
  next(first) {
    this.chain();
    const id = this.q.shift(),
      c = this.snd.c;
    if (c && c.state !== 'running' && c.state !== 'closed') c.resume().catch(() => {}); // closed: snd is about to make a new one
    const live = c && c.state === 'running' && !this.failed;
    if (!id) {
      this.busy = 0;
      if (live) this.squelch(c.currentTime, 0.16, 0.22);
      this.hide = 1.6;
      this.snd.duck?.(false);
      return;
    }
    this.busy = 1;
    this.snd.duck?.(true);
    const [o, d, txt, buf] = this.ix[id],
      lead = first ? 0.22 : 0.06;
    if (live) {
      const t = c.currentTime;
      if (first) this.squelch(t, 0.14, 0.25);
      const s = c.createBufferSource(),
        h = c.createBufferSource(),
        hg = c.createGain();
      s.buffer = buf;
      s.connect(this.inp);
      s.start(t + lead, o, d);
      h.buffer = this.snd.nb;
      hg.gain.value = 0.018;
      h.connect(hg);
      hg.connect(this.inp);
      h.start(t, 0, d + lead);
      this.src = [s, h];
    }
    this.log = (this.log || []).concat(id).slice(-400);
    this.cap = this.sign(id) ? '' : first ? txt : (this.cap + ' ' + txt).trim();
    this.show(this.cap);
    this.rem = d + lead + 0.05;
  }
  tick(dt) {
    if (this.rem > 0 && (this.rem -= dt) <= 0) {
      this.rem = 0;
      this.next(false);
    }
    if (this.hide > 0 && (this.hide -= dt) <= 0 && !this.busy) this.show('');
  }
  // direction to the line from where the skier stands
  direction(s) {
    const p = s.p,
      pr = progress(p.x, p.z),
      ahead = pr.d + 38 + Math.min(90, s.speed * 4) + Math.min(120, pr.off * 0.5),
      a = along(ahead),
      brg = (x, z) => Math.atan2(x, -z),
      b = brg(a[0] - p.x, a[1] - p.z),
      sm = normal(p.x, p.z, 14),
      down = brg(sm.x, sm.z);
    let c;
    if (Math.hypot(sm.x, sm.z) > 0.23 && !s.foot) {
      const r = wrap(b - down) * 57.3,
        m = Math.abs(r),
        sd = r > 0 ? 'r' : 'l';
      const uphill = height(a[0], a[1], 4) > p.y + 9;
      c = m > 112 && uphill ? 'up' : m < 17 ? (Math.random() < 0.5 ? 'dn' : 'dn2') : sd + (m < 45 ? 1 : m < 76 ? 2 : 3);
    } else {
      const r = wrap(b - s.yaw) * 57.3;
      c = Math.abs(r) > 125 ? 'c6' : 'c' + (((Math.round(r / 30) + 12 - 1) % 12) + 1);
      if (!this.ix[c]) c = r < 0 ? 'c9' : 'c3';
    }
    let L = 30;
    for (let d = ahead; d < Math.min(T.line.len, pr.d + 260); d += 20) {
      const q = along(d),
        q2 = along(d + 25);
      if (Math.abs(wrap(brg(q2[0] - q[0], q2[1] - q[1]) - b)) > 0.38) break;
      L = d - pr.d;
    }
    const dist = L > 170 ? 'd200' : L > 85 ? 'd100' : L > 48 ? 'd60' : 'd30';
    return { c, dist, off: pr.off, d: pr.d };
  }
  again(s) {
    const x = this.direction(s);
    this.say(x.off > 170 ? ['off2', x.c, x.dist] : [x.c, x.dist], true);
    this.last = this.t;
    this.cls = x.c.replace('dn2', 'dn');
  }
  ready(k) {
    return (this.cool[k] || 0) < this.t;
  }
  update(dt, s, bank, crew) {
    if (!this.on) return;
    this.chain();
    this.t += dt;
    if (s.lost) return;
    const t = this.t;
    if (s.fall) {
      if (this.ready('fall')) {
        this.cool.fall = t + 12;
        this.say(['fall'], true);
      }
      return;
    }
    if (s.dive > (s.through ? 0.7 : 0.4) && this.ready('tips')) {
      this.cool.tips = t + 40;
      this.last = t - 9;
      return this.say(['tips'], true);
    }
    // hazards in the direction of travel come first
    if (s.speed > 1.2) {
      const vx = s.v.x / s.speed,
        vz = s.v.z / s.speed,
        R = 9 + s.speed * 2.6;
      let hit = '',
        bridge = false;
      const ed =
        s.v.z > -0.6 * s.speed && T.corn && !s.over ? [0.4, 0.9, 1.4].map(q => T.corn.near(s.p.x + s.v.x * q, s.p.z + s.v.z * q)) : [];
      if (ed.some(e => e && e.a > -0.9 && e.a < 6 && e.reach > 0.5) && T.corn.near(s.p.x, s.p.z)?.a < 1 && this.ready('corn')) {
        this.cool.corn = t + 14;
        this.last = t - 9;
        return this.say(['corn'], true);
      }
      for (let d = 4; d < R; d += 1.1) {
        const x = s.p.x + vx * d,
          z = s.p.z + vz * d;
        height(x, z, 1);
        if (out.carve > 0.5) {
          hit = 'crev';
          break;
        }
        if (out.raw > 0.6 && d > 8) bridge = true;
        if (d > 6 && rockAt(x, z) > 0.72 && s.slope > 34 && !s.foot) {
          hit = 'rock';
          break;
        }
      }
      if (hit && this.ready(hit)) {
        this.cool[hit] = t + 9;
        this.last = t - 9;
        return this.say([hit], true);
      }
      if (bridge && this.ready('bridge')) {
        this.cool.bridge = t + 45;
        return this.say(['bridge']);
      }
    }
    if (crew?.near && s.speed > 1.2 && this.ready('ppl')) {
      const p = crew.near.g.position,
        k = ((p.x - s.p.x) * s.v.x + (p.z - s.p.z) * s.v.z) / (s.speed * Math.hypot(p.x - s.p.x, p.z - s.p.z));
      if (k > 0.75) {
        this.cool.ppl = t + 70;
        return this.say(['ppl']);
      }
    }
    if (s.held && t > 9 && !this.cool.someone && !this.busy) {
      const who = crew?.list.find(p => p.on && p.said && s.p.y > p.said.above);
      if (who) {
        this.cool.someone = 1e9;
        return this.say([who.said.clip]);
      }
    }
    if (s.speed > 5 && s.slick < 0.2 && !this.busy && this.ready('ice')) {
      let n = 0;
      for (const k of [1.6, 2, 2.4, 2.8]) if (slickAt(s.p.x + s.v.x * k, s.p.z + s.v.z * k) > 0.5) n++;
      if (n > 1) {
        this.cool.ice = t + 25;
        return this.say(['ice'], true);
      }
    }
    if (s.speed > 7 && s.soft < 0.3 && !this.busy && this.ready('soft')) {
      const k = 2.6,
        x = s.p.x + s.v.x * k,
        z = s.p.z + s.v.z * k;
      if (softAt(x, z) > s.soft + 0.3 && crustAt(x, z) < 0.3) {
        this.cool.soft = t + 60;
        return this.say(['soft']);
      }
    }
    if (s.through && s.crust > 0.5 && s.speed > 2 && this.ready('broke')) {
      this.cool.broke = t + 90;
      this.last = t - 9;
      return this.say(['broke'], true);
    }
    if (s.speed > 5 && s.crust < 0.2 && !this.busy && this.ready('crust')) {
      let n = 0;
      for (const k of [1.8, 2.2, 2.6]) if (crustAt(s.p.x + s.v.x * k, s.p.z + s.v.z * k) > 0.5) n++;
      if (n > 1) {
        this.cool.crust = t + 45;
        return this.say(['crust']);
      }
    }
    if (s.soft > 0.5 && s.crust < 0.3 && s.speed > 3 && !this.busy && this.ready('deep')) {
      this.cool.deep = 1e9;
      return this.say(['deep']);
    }
    if (this.busy) return;
    const x = this.direction(s),
      cls = x.c.replace('dn2', 'dn'),
      gap = t - this.last;
    if (T.way) {
      if (x.off > (on(x.d).p.shown ? 140 : 60)) return; // off the pistes he is on his own, unless he asks
      const f = fork(x.d);
      if (f && f.at - x.d > 40 && f.at - x.d < 190 && this.forked !== f.at + T.line.len) {
        this.forked = f.at + T.line.len;
        this.last = t;
        return this.say(['fork']);
      }
    }
    if (x.off > 150) {
      if (gap > 11) {
        this.last = t;
        this.cls = cls;
        this.say([s.held ? 'off2' : 'off1', x.c, x.dist]);
      }
      return;
    }
    if (s.rattle > 0.6 && this.ready('fast')) {
      this.cool.fast = t + 25;
      return this.say(['fast']);
    }
    if (bank > 0.55 && !this.foggy) {
      this.foggy = true;
      return this.say(['fog', x.c]);
    }
    if (bank < 0.2 && this.foggy) {
      this.foggy = false;
      return this.say(['clear']);
    }
    if (s.held) {
      if (gap > 28 && this.ready('rest')) {
        this.cool.rest = t + 90;
        this.last = t;
        this.say(['rest', x.c, x.dist]);
      }
      return;
    }
    if ((cls !== this.cls && gap > 5.5) || gap > 17) {
      const same = cls === this.cls;
      this.cls = cls;
      this.last = t;
      const st = s.slope > 13 && this.steepAhead(s, x) && this.ready('steep');
      if (st) this.cool.steep = t + 40;
      if (same && x.off < 22 && t > this.praise) {
        this.praise = t + 38;
        return this.say(['good' + (1 + Math.floor(Math.random() * 3))]);
      }
      this.say(st ? [x.c, 'steep'] : [x.c, x.dist]);
    }
  }
  steepAhead(s, x) {
    const a = along(x.d + 30),
      b = along(x.d + 60);
    return (height(a[0], a[1], 8) - height(b[0], b[1], 8)) / 30 > 0.84 && s.slope < 38;
  }
}
