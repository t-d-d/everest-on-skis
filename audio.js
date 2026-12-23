// The wind, the snow, the falls and the breathing are real recordings, cut into single clips (assets/hits.mp3, assets/beds.mp3; assets/sound.json says where each one is).
// Clips are played in random order at the pace of the game, so nothing is heard to go round. The slow score is synthesised.
const lerp = (a, b, t) => a + (b - a) * t, sat = x => Math.max(0, Math.min(1, x)), rnd = (a, b) => a + Math.random() * (b - a);
export class Sound {
  constructor() { this.on = false; this.music = .7; this.next = {}; this.was = {}; }
  async load() { // decoded once, before anything is played; without it the game still runs, only quietly
    try { const O = window.OfflineAudioContext || window.webkitOfflineAudioContext, get = f => fetch('assets/' + f).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r; }), dec = b => new O(1, 1, 44100).decodeAudioData(b);
      const [ix, h, b] = await Promise.all([get('sound.json').then(r => r.json()), ...['hits.mp3', 'beds.mp3'].map(f => get(f).then(r => r.arrayBuffer()).then(dec))]); this.ix = ix; this.bk = [h, b]; this.beds(); } catch (e) { this.failed = true; console.error('sounds did not load', e); }
  }
  start(ctx) {
    if (this.on) return; const c = this.c = ctx || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: .05 }); this.on = true; // a twentieth of a second in hand, so a busy moment does not starve it
    const m = this.master = c.createGain(); m.gain.value = .9; const lim = this.lim = c.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 6; m.connect(lim); lim.connect(c.destination);
    // the radio has its own way out, so wind and music cannot squash or bury it
    const vox = this.vox = c.createGain(), vl = c.createDynamicsCompressor(); vl.threshold.value = -10; vl.ratio.value = 8; vl.attack.value = .003; vox.connect(vl); vl.connect(c.destination);
    const an = this.an = c.createAnalyser(); an.fftSize = 2048; this.ad ??= new Float32Array(2048); lim.connect(an); vl.connect(an); this.wc = null; // what really goes out, for watch()
    if (this.nb?.sampleRate !== c.sampleRate) { const len = c.sampleRate * 4, nb = this.nb = c.createBuffer(2, len, c.sampleRate); for (let k = 0; k < 2; k++) { const d = nb.getChannelData(k); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; }
    const ir = this.ir = c.createBuffer(2, Math.round(c.sampleRate * 4.4), c.sampleRate), all = c.sampleRate * 5.5;  for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let l = 0; for (let i = 0; i < d.length; i++) { const t = i / all; l += (Math.random() * 2 - 1 - l) * (.55 - .45 * t); d[i] = l * Math.pow(1 - t, 2.6) * Math.min(1, i / 900, (d.length - i) / 9000); } } }
    this.rev = c.createConvolver(); this.rev.buffer = this.ir; const rg = c.createGain(); rg.gain.value = 1.23; this.rev.connect(rg); rg.connect(m);
    this.mus = c.createGain(); this.mus.gain.value = this.music; this.mus.connect(m); this.musR = c.createGain(); this.musR.gain.value = this.music; this.musR.connect(this.rev);
    this.fx = c.createGain(); this.fx.gain.value = 1; this.fx.connect(m); this.blow = c.createGain(); this.blow.gain.value = 1.3; this.blow.connect(vox); // blows go out beside the radio, so the wind cannot squash them
    this.nextB = c.currentTime + 1; this.inh = true; this.nextM = c.currentTime + .4; this.ch ??= 0; this.nextP = c.currentTime + 7; this.beds();
  }
  again() { // a new way out to the speaker. The recordings are kept, so it takes a few hundredths of a second
    const old = this.c; this.on = false; this.bed = null; this.next = {}; this.stopped = this.dug = false; clearTimeout(this.tT); this.tN = 0; this.start(); this.c.resume().catch(() => { }); if (old && old !== this.c && old.state !== 'closed') old.close().catch(() => { });
  }
  // A browser may take the sound away: another app wants the speaker, the headphones change, or the phone is too busy. It often says nothing about it, so listen to what really goes out.
  // Not running, clock standing still, or nothing at all coming out: first ask for it back, then make a new way out, waiting longer each time. want: there should be sound now
  watch(want, now = performance.now()) {
    if (!this.on || now < (this.wT || 0)) return; this.wT = now + 400; const c = this.c; if (!want || document.hidden) { this.bad = 0; this.wc = null; return; }
    if (this.moved) { this.moved = false; return this.renew(now); }
    const t = c.currentTime, d = this.ad; let ok = c.state === 'running' && (this.wc === null || t > this.wc); this.wc = t; if (ok) { this.an.getFloatTimeDomainData(d); let s = 0; for (let i = 0; i < d.length; i++) s += Math.abs(d[i]); ok = Number.isFinite(s) && (s > 0 || !this.bed); }
    if (ok) { this.bad = 0; if (now - (this.newAt || 0) > 20000) this.wait = 5; return; } this.bad = (this.bad || 0) + 1; if (c.state !== 'closed') c.resume().catch(() => { }); if (this.bad >= (this.wait ||= 5)) this.renew(now);
  }
  renew(now = performance.now()) { this.bad = 0; this.wait = Math.min(75, (this.wait || 5) * 2); this.newAt = now; this.again(); }
  touched() { if (this.on && this.bad > 0) this.bad > 2 ? this.renew() : this.c.state !== 'closed' && this.c.resume().catch(() => { }); } // some browsers only give it back while a finger is down
  // one clip of a kind, never the same one twice running. o: v loudness, r speed, t start, to where, cut length, pan, far: how much echo
  play(k, o = {}) {
    if (!this.on || !this.bk || this.c.state !== 'running') return 0; const c = this.c, L = this.ix[k]; let i = Math.floor(Math.random() * L.length); if (i === this.was[k]) i = (i + 1) % L.length; this.was[k] = i;
    const [b, at, d] = L[i], t = o.t ?? c.currentTime + .005, r = o.r ? typeof o.r === 'function' ? o.r(d) : o.r : 1, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.bk[b]; s.playbackRate.value = r; g.gain.value = o.v ?? 1; let out = g; s.connect(g);
    let len = d / r; if (o.cut && len > o.cut) { len = o.cut; const f = Math.min(.14, len / 2); g.gain.setValueAtTime(o.v ?? 1, t + len - f); g.gain.linearRampToValueAtTime(0, t + len); }
    if (o.pan && c.createStereoPanner) { out = c.createStereoPanner(); out.pan.value = o.pan; g.connect(out); } out.connect(o.to || this.blow); let e; if (o.far) { e = c.createGain(); e.gain.value = o.far; out.connect(e); e.connect(this.rev); } s.start(t, at, len * r + .02); s.onended = () => { g.disconnect(); out.disconnect(); e?.disconnect(); }; return len;
  }
  beds() { // the sounds that never stop, only rise and fall
    if (!this.on || !this.bk || this.bed) return; const c = this.c; this.bed = {}; for (const k of ['storm', 'howl', 'whoosh', 'ski', 'skid', 'grind']) { const [b, at, d] = this.ix[k][0], s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.bk[b]; s.loop = true; s.loopStart = at; s.loopEnd = at + d; f.type = 'lowpass'; f.frequency.automationRate = 'k-rate'; f.frequency.value = 18000; f.Q.value = .4; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(this.fx); s.start(0, at + Math.random() * d); this.bed[k] = { s, f, g }; }
  }
  setMusic(v) { this.music = v; if (this.on) { this.mus.gain.setTargetAtTime(v, this.c.currentTime, .6); this.musR.gain.setTargetAtTime(v, this.c.currentTime, .6); } }
  duck(d) { if (this.on) this.master.gain.setTargetAtTime(d ? .23 : .9, this.c.currentTime, d ? .07 : .5); }
  taste(still) { // a few notes at the new volume while the game is paused
    if (!this.on) return; const c = this.c; clearTimeout(this.tT); this.tT = setTimeout(() => still() && c.suspend(), 2600); c.resume().then(() => { const t = c.currentTime; this.mus.gain.setTargetAtTime(this.music, t, .04); this.musR.gain.setTargetAtTime(this.music, t, .04); if (t < (this.tN || 0)) return; this.tN = t + 1.1; [62, 69, 74].forEach((n, i) => this.pluck(t + .05 + i * .22, 440 * 2 ** ((n - 69) / 12), .07)); }); }
  pause(p) { clearTimeout(this.tT); if (!this.on) return; if (this.c.state === 'closed') return p ? 0 : this.again(); p ? this.c.suspend() : this.c.resume(); }
  tone(t, f, dur, vol, type, cut, att, dest = this.mus) {
    const c = this.c, g = c.createGain(), b = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.automationRate = 'k-rate'; b.frequency.setValueAtTime(cut * .5, t); b.frequency.linearRampToValueAtTime(cut, t + att); b.frequency.linearRampToValueAtTime(cut * .4, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.setTargetAtTime(0, t + dur * .6, dur * .16);
    for (const d of [-5, 4]) { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = d; o.connect(b); o.start(t); o.stop(t + dur + 1); } b.connect(g); g.connect(dest); g.connect(this.musR);
  }
  pluck(t, f, vol) { const c = this.c, g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0002, t + 4.5); for (const [m, a] of [[1, 1], [2.001, .32], [3.003, .10], [4.02, .05]]) { const o = c.createOscillator(), k = c.createGain(); o.frequency.value = f * m; k.gain.setValueAtTime(a, t); k.gain.exponentialRampToValueAtTime(a * .02, t + 4.5 / m); o.connect(k); k.connect(g); o.start(t); o.stop(t + 4.6); } g.connect(this.mus); g.connect(this.musR); }
  rumble() { this.play('fall', { v: 1.5, to: this.fx, far: .5 }); }
  // one clap in thick gloves, v: how near
  clap(v) { if (this.nClap > 5) return; this.nClap = (this.nClap || 0) + 1; setTimeout(() => this.nClap--, 90); if (this.on) this.play('clap', { v: Math.min(.4, v * .4), r: rnd(.75, .95), t: this.c.currentTime + Math.random() * .02 }); }
  hit(k, f) { // what the skier runs into, f: how hard
    if (!this.on || !this.bk || this.c.state !== 'running') return; const t = this.c.currentTime + .005, hard = f > .55;
    if (k === 'chatter') this.play('clat', { v: .25 + f * .7, r: rnd(.85, 1.15) });
    else if (k === 'stone') { this.play('stone', { v: .25 + f * .8, r: rnd(.8, 1.2) }); if (Math.random() < .6) this.play('clat', { v: .3 + f * .6, t: t + rnd(.02, .07), r: rnd(.9, 1.2) }); }
    else if (k === 'thud' || k === 'rock') { this.play(k + (hard ? 1 : 0), { v: k === 'thud' ? .7 + f * 1.5 : .9 + f * 1.3, r: rnd(.92, 1.08) }); if (hard && t > (this.next.oof || 0)) { this.next.oof = t + rnd(1.5, 3); this.play('oof', { v: 1.6, t: t + .06, r: rnd(.95, 1.04) }); this.inh = true; this.nextB = Math.max(this.nextB, t + .75); } } // winded: the next breath is in, and late
    else if (k === 'step') this.play('step', { v: .5 + f * .3, r: rnd(.92, 1.08), to: this.fx });
    else this.play(k, { v: k === 'clack' ? 1.6 : 1.9, r: rnd(.95, 1.05) });
  }
  update(o) { // {speed, slip, edge, air, rock, alt, exert, cloud, held, reveal, inside, ice, stop}
    if (!this.on || this.c.state !== 'running') return; const c = this.c, t = c.currentTime, set = (p, v, k = .12) => p.setTargetAtTime(v, t, k), gust = o.gust ?? .5 + .5 * Math.sin(t * .23) * Math.sin(t * .37 + 1) + .2 * Math.sin(t * 1.7);
    const hi = sat((o.alt - 6000) / 2600), v = Math.min(1, o.speed / 24), on = o.air || o.held ? 0 : 1, snow = on * (1 - o.rock * .8), sl = on * Math.min(1, Math.abs(o.slip) / 5 + o.edge * .1), B = this.bed;
    if (B) {
      const w = (.20 + .5 * hi) * (.55 + .9 * gust) + .8 * v; set(B.storm.g.gain, .56 * w, .3); set(B.storm.f.frequency, Math.min(20000, 2500 + 6000 * gust * hi + 14000 * v), .4); set(B.howl.g.gain, .28 * hi * (.3 + gust) + .10 * v, .5); set(B.whoosh.g.gain, .2 * hi * gust + .25 * v + o.cloud * .06, .4);
      const m = Math.min(1, o.speed / 14); set(B.ski.g.gain, snow * Math.min(1, o.speed / 8) * (.75 - .2 * m), .08); set(B.ski.f.frequency, 1500 + 15000 * m * m, .1); set(B.skid.g.gain, snow * sat(sl * 1.3 - .25) * Math.min(1, o.speed / 5) * .8, .07); set(B.grind.g.gain, on * o.rock * Math.min(1, o.speed / 2.5) * 1.1, .05);
      const dig = (k, v) => this.play(k, { v: v * snow * Math.min(1, o.speed / 11), r: rnd(.93, 1.07), to: this.fx });
      if (o.stop && sl > .3 && !this.stopped && o.speed > 3) { this.stopped = true; this.next.dig = t + 1.5; dig('stop', 2.3); } else if (!o.stop) { this.stopped = false; if (sl > .42 && !this.dug && o.speed > 3 && t > (this.next.dig || 0)) { this.next.dig = t + .8; dig('turn', 1.7); } } this.dug = sl > (this.dug ? .25 : .42); // the edges bite
      if (o.speed > 8 && t > (this.next.flap || 0)) { this.next.flap = t + rnd(.10, .34) * (1.5 - gust * .5); this.play('flap', { v: sat((o.speed - 6) / 14) * rnd(.4, 1) * .8, r: rnd(.9, 1.1), to: this.fx }); }
      if (o.ice) { this.next.ice ??= t + rnd(5, 14); if (t > this.next.ice) { this.next.ice = t + rnd(9, 32); this.play('ice', { v: rnd(.9, 2.2), r: rnd(.75, 1.05), pan: rnd(-.8, .8), far: .35, to: this.fx }); } }
      // breath: slow up to quick and open-mouthed with height and effort, faint lower down
      if (t > this.nextB - .1) { const e = Math.min(1, o.exert * .8 + hi * .45), T = Math.max(t + .01, this.nextB), d = lerp(2.9, .95, e ** .8) * rnd(.95, 1.06) * (this.inh ? .47 : .53); this.play(this.inh ? 'bin' : 'bout', { t: T, v: lerp(.18, 1, e) * (o.inside ? 1 : .5) * rnd(.85, 1.1) * 1.2, r: q => Math.max(.88, Math.min(1.16, q / d)) * rnd(.97, 1.04), cut: d * 1.12, to: this.fx }); this.nextB = T + d; this.inh = !this.inh; this.onBreath && !this.inh && this.onBreath(d); }
      if (hi > .35 && o.exert > .25 && t > (this.next.beat || 0)) { this.next.beat = t + lerp(.82, .60, o.exert); this.play('beat', { v: .9 * o.exert, to: this.fx }); }
    }
    // score
    if (t > this.nextM - .3) { const C = [[38, 57, 62, 66, 69], [35, 54, 62, 66, 73], [43, 55, 59, 66, 74], [40, 52, 59, 67, 74], [38, 57, 64, 66, 73], [31, 55, 62, 69, 71], [33, 57, 61, 64, 76]], h = C[this.ch % C.length], T = Math.max(t, this.nextM), D = 13; const f = n => 440 * 2 ** ((n - 69) / 12), lift = Math.min(1, o.reveal);
      this.tone(T, f(h[0]), D + 3, .11, 'triangle', 340, 3); h.slice(1).forEach((n, i) => this.tone(T + i * .5, f(n), D + 2, .030 + .014 * lift, 'sawtooth', 700 + 1500 * lift, 4.5)); if (lift > .5) this.tone(T + 1, f(h[3] + 12), D, .022, 'triangle', 2600, 5); this.chord = h; this.ch++; this.nextM = T + D; }
    if (t > this.nextP && this.chord) { const n = this.chord[1 + Math.floor(Math.random() * 4)] + 12; const f = 440 * 2 ** ((n - 69) / 12); this.pluck(t + .02, f, .055); if (Math.random() < .5) this.pluck(t + .75, f * (Math.random() < .5 ? 1.5 : 1.3348), .035); this.nextP = t + 2.8 + Math.random() * 5; }
  }
}
