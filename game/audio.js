// The wind, the snow, the falls and the breathing are real recordings, cut into single clips (assets/hits.mp3, assets/beds.mp3; assets/sound.json says where each one is).
// Clips are played in random order at the pace of the game, so nothing is heard to go round.
// The slow score is seven chords, each in a soft and a bright version, and nine single notes, with their echo already in them (assets/music.mp3; assets/music.json says at which byte each starts and ends).
// The game picks the notes and their moments. Only the chord playing and the next one are kept unpacked, so the music takes little memory.
import { lerp } from './math.js';
import { NOISES } from './noises.js';
const sat = x => Math.max(0, Math.min(1, x)),
  rnd = (a, b) => a + Math.random() * (b - a);
const CHORDS = [
  [57, 62, 66, 69],
  [54, 62, 66, 73],
  [55, 59, 66, 74],
  [52, 59, 67, 74],
  [57, 64, 66, 73],
  [55, 62, 69, 71],
  [57, 61, 64, 76],
]; // what a single note may be picked from, an octave up
const unpack = (b, rate = 44100) => new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, rate).decodeAudioData(b),
  get = f =>
    fetch(new URL('../assets/' + f, import.meta.url)).then(r => {
      if (!r.ok) throw new Error(f + ' ' + r.status);
      return r;
    });
const WIND = 7.5, // how loud the wind of his speed is at 86 km/h, and his skis on firm snow at 50
  SKIS = 0.42;
export class Sound {
  constructor() {
    this.on = false;
    this.music = 0.7;
    this.next = {};
    this.was = {};
  }
  async load() {
    // decoded once, before anything is played; without it the game still runs, only quietly
    this.score = this.loadMusic();
    try {
      const [ix, h, b] = await Promise.all([
        get('sound.json').then(r => r.json()),
        ...['hits.mp3', 'beds.mp3'].map(f =>
          get(f)
            .then(r => r.arrayBuffer())
            .then(b => unpack(b)),
        ),
      ]);
      this.ix = ix;
      this.bk = [h, b];
      this.beds();
    } catch (e) {
      this.failed = true;
      console.error('sounds did not load', e);
    }
  }
  async loadMusic() {
    // nobody waits for this: the music comes in when it is there
    try {
      const [ix, b] = await Promise.all([get('music.json').then(r => r.json()), get('music.mp3').then(r => r.arrayBuffer())]);
      this.mb = b;
      this.notes = await Promise.all(ix.pluck.map(async ([n, a, z]) => [n, await unpack(b.slice(a, z), 22050)]));
      this.tunes = new Map();
      this.mi = ix;
      this.tune(this.ch || 0);
    } catch (e) {
      console.error('music did not load', e);
    }
  }
  tune(k) {
    // a chord, soft and bright, or nothing if it is still being unpacked
    const n = CHORDS.length,
      L = this.tunes;
    k %= n;
    if (!L.has(k)) {
      const e = {};
      L.set(k, e);
      for (const q of [...L.keys()]) if (q !== k && q !== (k + n - 1) % n) L.delete(q);
      Promise.all(this.mi.chord[k].map(([a, z]) => unpack(this.mb.slice(a, z), 22050))).then(
        b => {
          e.b = b;
        },
        () => {
          e.b = [];
        },
      );
    }
    return L.get(k).b;
  }
  start(ctx) {
    if (this.on) return;
    const c = (this.c = ctx || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 0.05 }));
    this.on = true; // a twentieth of a second in hand, so a busy moment does not starve it
    const m = (this.master = c.createGain());
    m.gain.value = 0.9;
    const lim = (this.lim = c.createDynamicsCompressor());
    lim.threshold.value = -12;
    lim.ratio.value = 6;
    m.connect(lim);
    lim.connect(c.destination);
    // the radio has its own way out, so wind and music cannot squash or bury it
    const vox = (this.vox = c.createGain()),
      vl = c.createDynamicsCompressor();
    vl.threshold.value = -10;
    vl.ratio.value = 8;
    vl.attack.value = 0.003;
    vox.connect(vl);
    vl.connect(c.destination);
    const an = (this.an = c.createAnalyser());
    an.fftSize = 2048;
    this.ad ??= new Float32Array(2048);
    lim.connect(an);
    vl.connect(an);
    this.wc = null; // what really goes out, for watch()
    if (this.nb?.sampleRate !== c.sampleRate) {
      const len = c.sampleRate * 4,
        nb = (this.nb = c.createBuffer(2, len, c.sampleRate));
      for (let k = 0; k < 2; k++) {
        const d = nb.getChannelData(k);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
    }
    this.mus = c.createGain();
    this.mus.gain.value = this.music;
    this.mus.connect(m);
    this.fx = c.createGain();
    this.fx.gain.value = 1;
    this.fx.connect(m);
    this.lungs = c.createGain();
    this.lungs.gain.value = this.br = 0;
    this.brT = c.currentTime;
    this.lungs.connect(this.fx);
    this.blow = c.createGain();
    this.blow.gain.value = 1.3;
    this.blow.connect(vox); // blows go out beside the radio, so the wind cannot squash them
    this.nextB = c.currentTime + 1;
    this.inh = true;
    this.nextM = c.currentTime + 0.4;
    this.ch ??= 0;
    this.nextP = c.currentTime + 7;
    this.beds();
  }
  again() {
    // a new way out to the speaker. The recordings are kept, so it takes a few hundredths of a second
    const old = this.c;
    this.on = false;
    this.bed = null;
    this.next = {};
    this.stopped = this.dug = false;
    clearTimeout(this.tT);
    this.tN = 0;
    this.start();
    this.c.resume().catch(() => {});
    if (old && old !== this.c && old.state !== 'closed') old.close().catch(() => {});
  }
  // A browser may take the sound away: another app wants the speaker, the headphones change, or the phone is too busy. It often says nothing about it, so listen to what really goes out.
  // Not running, clock standing still, or nothing at all coming out: first ask for it back, then make a new way out, waiting longer each time. want: there should be sound now
  watch(want, now = performance.now()) {
    if (!this.on || now < (this.wT || 0)) return;
    this.wT = now + 400;
    const c = this.c;
    if (!want || document.hidden) {
      this.bad = 0;
      this.wc = null;
      return;
    }
    if (this.moved) {
      this.moved = false;
      return this.renew(now);
    }
    const t = c.currentTime,
      d = this.ad;
    let ok = c.state === 'running' && (this.wc === null || t > this.wc);
    this.wc = t;
    if (ok) {
      this.an.getFloatTimeDomainData(d);
      let s = 0;
      for (let i = 0; i < d.length; i++) s += Math.abs(d[i]);
      ok = Number.isFinite(s) && (s > 0 || !this.bed);
    }
    if (ok) {
      this.bad = 0;
      if (now - (this.newAt || 0) > 20000) this.wait = 5;
      return;
    }
    this.bad = (this.bad || 0) + 1;
    if (c.state !== 'closed') c.resume().catch(() => {});
    if (this.bad >= (this.wait ||= 5)) this.renew(now);
  }
  renew(now = performance.now()) {
    this.bad = 0;
    this.wait = Math.min(75, (this.wait || 5) * 2);
    this.newAt = now;
    this.again();
  }
  touched() {
    if (this.on && this.bad > 0) this.bad > 2 ? this.renew() : this.c.state !== 'closed' && this.c.resume().catch(() => {});
  } // some browsers only give it back while a finger is down
  // one clip of a kind, never the same one twice running. o: v loudness, r speed, t start, to where, cut length, pan
  play(k, o = {}) {
    if (!this.on || !this.bk || this.c.state !== 'running') return 0;
    const c = this.c,
      L = this.ix[k];
    let i = Math.floor(Math.random() * L.length);
    if (i === this.was[k]) i = (i + 1) % L.length;
    this.was[k] = i;
    const [b, at, d] = L[i],
      t = o.t ?? c.currentTime + 0.005,
      r = o.r ? (typeof o.r === 'function' ? o.r(d) : o.r) : 1,
      s = c.createBufferSource(),
      g = c.createGain();
    s.buffer = this.bk[b];
    s.playbackRate.value = r;
    g.gain.value = o.v ?? 1;
    let out = g;
    s.connect(g);
    let len = d / r;
    if (o.cut && len > o.cut) {
      len = o.cut;
      const f = Math.min(0.14, len / 2);
      g.gain.setValueAtTime(o.v ?? 1, t + len - f);
      g.gain.linearRampToValueAtTime(0, t + len);
    }
    if (o.pan && c.createStereoPanner) {
      out = c.createStereoPanner();
      out.pan.value = o.pan;
      g.connect(out);
    }
    out.connect(o.to || this.blow);
    s.start(t, at, len * r + 0.02);
    s.onended = () => {
      g.disconnect();
      out.disconnect();
    };
    return len;
  }
  beds() {
    // the sounds that never stop, only rise and fall
    if (!this.on || !this.bk || this.bed) return;
    const c = this.c;
    this.bed = {};
    // rush: the wind of his own speed, the mountain's recording with its gusts evened out, on its own, so that it can climb in pitch
    for (const k of ['storm', 'howl', 'whoosh', 'rush', 'ski', 'skid', 'grind']) {
      const [b, at, d] = this.ix[k][0],
        s = c.createBufferSource(),
        f = c.createBiquadFilter(),
        g = c.createGain();
      s.buffer = this.bk[b];
      s.loop = true;
      s.loopStart = at;
      s.loopEnd = at + d;
      f.type = 'lowpass';
      f.frequency.automationRate = 'k-rate';
      f.frequency.value = 18000;
      f.Q.value = 0.4;
      g.gain.value = 0;
      s.connect(f);
      if (k === 'rush') {
        // without its lowest rumble, which a phone can not play and which would only push the rest down
        const h = c.createBiquadFilter();
        h.type = 'highpass';
        h.frequency.value = 160;
        f.connect(h);
        h.connect(g);
      } else f.connect(g);
      g.connect(this.fx);
      s.start(0, at + Math.random() * d);
      this.bed[k] = { s, f, g };
    }
  }
  setMusic(v) {
    this.music = v;
    if (this.on) this.mus.gain.setTargetAtTime(v, this.c.currentTime, 0.6);
  }
  duck(d) {
    if (this.on) this.master.gain.setTargetAtTime(d ? 0.23 : 0.9, this.c.currentTime, d ? 0.07 : 0.5);
  }
  taste(still) {
    // a few notes at the new volume while the game is paused
    if (!this.on) return;
    const c = this.c;
    clearTimeout(this.tT);
    this.tT = setTimeout(() => still() && c.suspend(), 2600);
    c.resume().then(
      () => {
        const t = c.currentTime;
        this.mus.gain.setTargetAtTime(this.music, t, 0.04);
        if (t < (this.tN || 0)) return;
        this.tN = t + 1.1;
        [62, 69, 74].forEach((n, i) => this.pluck(t + 0.05 + i * 0.22, n, 0.07));
      },
      () => {},
    );
  }
  pause(p) {
    clearTimeout(this.tT);
    if (!this.on) return;
    if (this.c.state === 'closed') return p ? 0 : this.again();
    (p ? this.c.suspend() : this.c.resume()).catch(() => {});
  }
  note(b, t, v, r = 1) {
    if (!(v > 0.001)) return;
    const c = this.c,
      s = c.createBufferSource(),
      g = c.createGain();
    s.buffer = b;
    s.playbackRate.value = r;
    g.gain.value = v;
    s.connect(g);
    g.connect(this.mus);
    s.onended = () => g.disconnect();
    s.start(t);
  }
  pluck(t, n, vol) {
    if (!this.mi) return;
    const [m, b] = this.notes.reduce((a, x) => (Math.abs(x[0] - n) < Math.abs(a[0] - n) ? x : a));
    this.note(b, t, vol * this.mi.v.pluck, 2 ** ((n - m) / 12));
  } // the nearest one there is, at most two semitones up or down
  rumble() {
    this.play('fall', { v: 1.5, to: this.fx });
  }
  // a sound worked out here and not recorded (noises.js). v: how loud, pan: -1 left to 1 right
  odd(k, v = 1, pan = 0, r = 1) {
    if (!this.on || this.c.state !== 'running') return;
    const c = this.c,
      b = ((this.odds ??= {})[k] ??= NOISES[k](44100));
    if (b instanceof Float32Array) {
      const a = (this.odds[k] = c.createBuffer(1, b.length, 44100));
      a.copyToChannel(b, 0);
    }
    const s = c.createBufferSource(),
      g = c.createGain();
    s.buffer = this.odds[k];
    s.playbackRate.value = r;
    g.gain.value = v;
    let out = g;
    if (pan && c.createStereoPanner) {
      out = c.createStereoPanner();
      out.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(out);
    }
    s.connect(g);
    out.connect(this.blow);
    s.onended = () => out.disconnect();
    s.start();
  }
  // a stream near by, for as long as there is one. v: how loud, pan: which side of him
  brook(v, pan) {
    if (!this.on || this.c.state !== 'running') return;
    const c = this.c;
    let b = this.stream;
    if (b?.c !== c) {
      if (!v) return;
      const g = c.createGain(),
        p = c.createStereoPanner?.(),
        s = c.createBufferSource(),
        d = NOISES.brook(22050),
        a = c.createBuffer(1, d.length, 22050);
      a.copyToChannel(d, 0);
      s.buffer = a;
      s.loop = true;
      g.gain.value = 0;
      s.connect(g);
      if (p) g.connect(p);
      (p || g).connect(this.fx);
      s.start();
      b = this.stream = { c, g, p };
    }
    b.g.gain.setTargetAtTime(v, c.currentTime, 0.25);
    b.p?.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, pan)), c.currentTime, 0.25);
  }
  // one clap in thick gloves, v: how near
  clap(v) {
    if (this.nClap > 5) return;
    this.nClap = (this.nClap || 0) + 1;
    setTimeout(() => this.nClap--, 90);
    if (this.on) this.play('clap', { v: Math.min(0.4, v * 0.4), r: rnd(0.75, 0.95), t: this.c.currentTime + Math.random() * 0.02 });
  }
  hit(k, f) {
    // what the skier runs into, f: how hard
    if (!this.on || !this.bk || this.c.state !== 'running') return;
    const t = this.c.currentTime + 0.005,
      hard = f > 0.55;
    if (k === 'chatter') this.play('clat', { v: 0.25 + f * 0.7, r: rnd(0.85, 1.15) });
    else if (k === 'stone') {
      this.play('stone', { v: 0.25 + f * 0.8, r: rnd(0.8, 1.2) });
      if (Math.random() < 0.6) this.play('clat', { v: 0.3 + f * 0.6, t: t + rnd(0.02, 0.07), r: rnd(0.9, 1.2) });
    } else if (k === 'thud' || k === 'rock') {
      this.play(k + (hard ? 1 : 0), { v: k === 'thud' ? 0.7 + f * 1.5 : 0.9 + f * 1.3, r: rnd(0.92, 1.08) });
      if (hard && t > (this.next.oof || 0)) {
        this.next.oof = t + rnd(1.5, 3);
        this.play('oof', { v: 1.6, t: t + 0.06, r: rnd(0.95, 1.04) });
        this.inh = true;
        this.nextB = Math.max(this.nextB, t + 0.75);
      }
    } // winded: the next breath is in, and late
    else if (k === 'crack') {
      this.play('ice', { v: 2.2, r: rnd(1.25, 1.45) });
      this.play('crunch', { v: 1.1, r: 0.7, t: t + 0.05 });
    } else if (k === 'creak') {
      this.play('ice', { v: 0.5 + f * 0.9, r: rnd(1.5, 1.75), cut: 0.5, to: this.fx });
    } // breakable crust: about to go, gone, and each piece after that
    else if (k === 'crust') {
      this.play('crunch', { v: 1 + f * 0.8, r: rnd(0.72, 0.82) });
      this.play('ice', { v: 1 + f, r: rnd(1.7, 1.95), cut: 0.35 });
      this.play('thud0', { v: 0.3 + f * 0.6, r: 0.8, t: t + 0.03 });
    } else if (k === 'plate') this.play(Math.random() < 0.5 ? 'step' : 'crunch', { v: 0.2 + f * 0.45, r: rnd(0.85, 1.15), to: this.fx });
    else if (k === 'splash') this.odd('splash', 0.5 + f * 0.5);
    else if (k === 'cornice') {
      this.play('thud1', { v: 2, r: 0.62 });
      this.play('crunch', { v: 1.6, r: 0.55, t: t + 0.04 });
      this.play('fall', { v: 1.1, r: 1.1, t: t + 0.15, to: this.fx });
    } else if (k === 'pole') {
      this.play('step', { v: 0.2 + Math.min(f, 0.6) * 0.3, r: rnd(1.35, 1.55), cut: 0.13, to: this.fx });
      if (f > 0.8) this.play('ice', { v: 0.35, r: rnd(1.8, 2), cut: 0.12, to: this.fx }); // its point on ice
    } else if (k === 'step') this.play('step', { v: 0.5 + f * 0.3, r: rnd(0.92, 1.08), to: this.fx });
    else this.play(k, { v: k === 'clack' ? 1.6 : 1.9, r: rnd(0.95, 1.05) });
  }
  update(o) {
    // hush: how still the air is on this mountain. hard: how hard and rough the snow is under his skis
    // scrapes: how much snow he scrapes off with them, 0 to 1
    // {speed, scrapes, air, rock, high (how hard the wind howls up here), exert, cloud, held, reveal, inside, ice, stop, breath, near}
    if (!this.on || this.c.state !== 'running') return;
    const c = this.c,
      t = c.currentTime,
      set = (p, v, k = 0.12) => p.setTargetAtTime(v, t, k),
      gust = o.gust ?? 0.5 + 0.5 * Math.sin(t * 0.23) * Math.sin(t * 0.37 + 1) + 0.2 * Math.sin(t * 1.7);
    const hi = o.high,
      loud = 1 - 0.85 * (o.hush || 0),
      sp = o.speed,
      u = Math.min(1.2, sp / 24), // his speed: 1 at 86 km/h
      rush = u ** 2.2, // wind in the ears climbs far faster than speed does: twice as fast is more than four times as strong
      on = o.air || o.held ? 0 : 1,
      snow = on * (1 - o.rock * 0.8),
      sl = on * o.scrapes,
      B = this.bed;
    if (B) {
      const w = (0.2 + 0.5 * hi) * (0.55 + 0.9 * gust) * loud;
      set(B.storm.g.gain, 0.56 * w, 0.3);
      set(B.storm.f.frequency, Math.min(20000, 2500 + 6000 * gust * hi), 0.4);
      set(B.howl.g.gain, 0.28 * hi * (0.3 + gust) * loud, 0.5);
      set(B.whoosh.g.gain, 0.2 * hi * gust * loud + o.cloud * 0.06, 0.4);
      // quick to follow, so that every bit of speed won or lost is heard at once
      set(B.rush.g.gain, WIND * rush, 0.07);
      set(B.rush.f.frequency, Math.min(18000, 300 + 7000 * u ** 1.6), 0.07);
      set(B.rush.s.playbackRate, 0.65 + 0.6 * u, 0.07);
      const m = Math.min(1, sp / 22);
      set(B.ski.g.gain, snow * SKIS * Math.min(1.25, (sp / 14) ** 0.9) * (1 + 0.5 * (o.soft || 0)) * (1 - 0.6 * (o.slick || 0)), 0.08);
      set(B.ski.s.playbackRate, 0.8 + 0.3 * Math.min(1.4, sp / 18), 0.1);
      const so = o.soft || 0,
        ic = o.slick || 0,
        cr = o.crust || 0,
        ha = (o.hard || 0) * (1 - ic) * (1 - cr);
      set(B.ski.f.frequency, (1100 + 15500 * m ** 1.5) * (1 - 0.86 * Math.min(1, so * 1.15 + (o.under || 0) * 0.3)), 0.12);
      /* deep snow: a low, dull hiss */ set(
        B.skid.g.gain,
        snow *
          Math.min(1.1, (sp / 11) ** 0.8) *
          (sat(sl * 1.3 - 0.25) * 0.8 * (1 - 0.7 * so) +
            ic * (0.35 + 0.4 * sl) * (0.45 + 0.9 * Math.random()) +
            cr * (0.22 + 0.25 * sl) +
            ha * (0.1 + 0.3 * sl) * (0.5 + 0.8 * Math.random())),
        ic > 0.1 || ha > 0.1 ? 0.02 : 0.07,
      );
      set(B.skid.s.playbackRate, (1 + 0.4 * ic - 0.38 * cr + 0.2 * ha) * (0.86 + 0.2 * Math.min(1.5, sp / 14)), 0.05);
      /* ice: a loud, hard scrape that chatters */ set(B.skid.f.frequency, (18000 - 15500 * Math.min(1, so * 1.2)) * (1 - 0.82 * cr), 0.12);
      /* on crust that holds: a lower scrape, hollow underneath */ set(
        B.grind.g.gain,
        on * o.rock * Math.min(1.3, (sp / 5) ** 0.7) * 1.1,
        0.05,
      );
      set(B.grind.s.playbackRate, 0.85 + 0.2 * Math.min(1.5, sp / 8), 0.08);
      const dig = (k, v) => this.play(k, { v: v * snow * Math.min(1.05, sp / 11), r: rnd(0.93, 1.07), to: this.fx });
      if (o.stop && sl > 0.3 && !this.stopped && o.speed > 3) {
        this.stopped = true;
        this.next.dig = t + 1.5;
        dig('stop', 2.3 - 1.1 * so);
      } else if (!o.stop) {
        this.stopped = false;
        if (sl > 0.42 && !this.dug && o.speed > 3 && t > (this.next.dig || 0)) {
          this.next.dig = t + 0.8;
          dig('turn', 1.7 - 0.9 * so);
        }
      }
      this.dug = sl > (this.dug ? 0.25 : 0.42); // the edges bite
      if (sp > 7 && t > (this.next.flap || 0)) {
        this.next.flap = t + rnd(0.1, 0.34) * (1.5 - gust * 0.5) * Math.max(0.45, 14 / (sp + 4)); // his clothes flap quicker, harder and higher
        this.play('flap', {
          v: Math.min(1.4, ((sp - 5) / 15) ** 1.6) * rnd(0.4, 1) * 0.8,
          r: rnd(0.9, 1.1) * (0.85 + 0.2 * Math.min(1.5, sp / 16)),
          to: this.fx,
        });
      }
      if (o.ice) {
        this.next.ice ??= t + rnd(5, 14);
        if (t > this.next.ice) {
          this.next.ice = t + rnd(9, 32);
          this.play('ice', { v: rnd(0.9, 2.2), r: rnd(0.75, 1.05), pan: rnd(-0.8, 0.8), to: this.fx });
        }
      }
      // breath: slow up to quick and open-mouthed with height and effort, faint lower down. It is held in a fall, and comes back with a breath in
      const br = o.breath ?? 1;
      this.br += (br - this.br) * (1 - Math.exp((this.brT - t) / (br < this.br ? 0.18 : 0.4)));
      this.brT = t;
      set(this.lungs.gain, this.br, 0.03);
      if (br < 0.02) {
        this.nextB = Math.max(this.nextB, t + 0.25);
        this.inh = true;
      } else if (t > this.nextB - 0.1) {
        const e = Math.min(1, o.exert * 0.8 + hi * 0.45),
          T = Math.max(t + 0.01, this.nextB),
          d = lerp(2.9, 0.95, e ** 0.8) * rnd(0.95, 1.06) * (this.inh ? 0.47 : 0.53);
        this.play(this.inh ? 'bin' : 'bout', {
          t: T,
          v: lerp(0.18, 1, e) * (o.inside ? 1 : 0.5) * rnd(0.85, 1.1) * 1.2,
          r: q => Math.max(0.88, Math.min(1.16, q / d)) * rnd(0.97, 1.04),
          cut: d * 1.12,
          to: this.lungs,
        });
        this.nextB = T + d;
        this.inh = !this.inh;
        this.onBreath && !this.inh && this.onBreath(d);
      }
      if (hi > 0.35 && o.exert > 0.25 && t > (this.next.beat || 0)) {
        this.next.beat = t + lerp(0.82, 0.6, o.exert);
        this.play('beat', { v: 0.9 * o.exert * (o.near ?? 1), to: this.fx });
      }
    }
    // score
    if (!this.mi) return;
    if (t > this.nextM - 0.3) {
      const b = this.tune(this.ch);
      if (b) {
        const T = Math.max(t, this.nextM),
          lift = sat((o.reveal - 0.15) / 0.85);
        b.forEach((x, i) => this.note(x, T, (i ? lift : 1 - lift) * this.mi.v.chord));
        this.chord = CHORDS[this.ch % CHORDS.length];
        this.tune(++this.ch);
        this.nextM = T + 13 + 14 * (o.hush || 0);
      }
    }
    if (t > this.nextP && this.chord) {
      const n = this.chord[Math.floor(Math.random() * 4)] + 12;
      this.pluck(t + 0.02, n, 0.055);
      if (Math.random() < 0.5) this.pluck(t + 0.75, n + (Math.random() < 0.5 ? 7 : 5), 0.035);
      this.nextP = t + (2.8 + Math.random() * 5) * (1 + 1.5 * (o.hush || 0));
    }
  }
}
