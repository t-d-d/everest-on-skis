// All sound is synthesised: wind, skis on snow, breathing, heartbeat, and a slow generative score.
export class Sound {
  constructor() { this.on = false; this.music = .7; }
  start(ctx) {
    if (this.on) return; const c = this.c = ctx || new (window.AudioContext || window.webkitAudioContext)(); this.on = true;
    const m = this.master = c.createGain(); m.gain.value = .9; const lim = c.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 6; m.connect(lim); lim.connect(c.destination);
    // the radio has its own way out, so wind and music cannot squash or bury it
    const vox = this.vox = c.createGain(), vl = c.createDynamicsCompressor(); vl.threshold.value = -10; vl.ratio.value = 8; vl.attack.value = .003; vox.connect(vl); vl.connect(c.destination);
    const len = c.sampleRate * 4, nb = this.nb = c.createBuffer(2, len, c.sampleRate); for (let k = 0; k < 2; k++) { const d = nb.getChannelData(k); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; }
    const ir = c.createBuffer(2, c.sampleRate * 5.5, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let l = 0; for (let i = 0; i < d.length; i++) { const t = i / d.length; l += (Math.random() * 2 - 1 - l) * (.55 - .45 * t); d[i] = l * Math.pow(1 - t, 2.6) * Math.min(1, i / 900); } }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 1.1; this.rev.connect(rg); rg.connect(m);
    this.mus = c.createGain(); this.mus.gain.value = this.music; this.mus.connect(m); this.musR = c.createGain(); this.musR.gain.value = this.music; this.musR.connect(this.rev);
    const noise = (type, f, q, rate = 1) => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; s.playbackRate.value = rate; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(b); b.connect(g); g.connect(m); s.start(0, Math.random() * 3); return { b, g }; };
    this.w1 = noise('lowpass', 260, .6, .7); this.w2 = noise('bandpass', 620, 2.6); this.w3 = noise('bandpass', 1500, 5, .9);
    this.s1 = noise('bandpass', 900, .7); this.s2 = noise('highpass', 3600, .5); this.s3 = noise('bandpass', 260, 1.1, .5);
    this.nextB = c.currentTime + 1; this.inh = true; this.nextM = c.currentTime + .4; this.ch = 0; this.nextP = c.currentTime + 7; this.nextH = 0;
  }
  setMusic(v) { this.music = v; if (this.on) { this.mus.gain.setTargetAtTime(v, this.c.currentTime, .6); this.musR.gain.setTargetAtTime(v, this.c.currentTime, .6); } }
  duck(d) { if (this.on) this.master.gain.setTargetAtTime(d ? .28 : .9, this.c.currentTime, d ? .07 : .5); }
  pause(p) { if (this.on) p ? this.c.suspend() : this.c.resume(); }
  breath(t, inhale, dur, vol) {
    const c = this.c, s = c.createBufferSource(); s.buffer = this.nb; s.loop = true; const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * (inhale ? .55 : .18)); g.gain.exponentialRampToValueAtTime(.0004, t + dur);
    for (const [f0, f1, q, a] of inhale ? [[900, 1500, 2.2, .8], [2300, 3000, 3, .35]] : [[720, 430, 1.7, 1.1], [1500, 1050, 2.4, .45]]) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.linearRampToValueAtTime(f1, t + dur); const k = c.createGain(); k.gain.value = a; s.connect(b); b.connect(k); k.connect(g); }
    g.connect(this.master); s.start(t, Math.random() * 3); s.stop(t + dur + .05);
  }
  tone(t, f, dur, vol, type, cut, att, dest = this.mus) {
    const c = this.c, g = c.createGain(), b = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.setValueAtTime(cut * .5, t); b.frequency.linearRampToValueAtTime(cut, t + att); b.frequency.linearRampToValueAtTime(cut * .4, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.setTargetAtTime(0, t + dur * .6, dur * .16);
    for (const d of [-5, 4]) { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = d; o.connect(b); o.start(t); o.stop(t + dur + 1); } b.connect(g); g.connect(dest); g.connect(this.musR);
  }
  pluck(t, f, vol) { const c = this.c, g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0002, t + 4.5); for (const [m, a] of [[1, 1], [2.001, .32], [3.003, .10], [4.02, .05]]) { const o = c.createOscillator(), k = c.createGain(); o.frequency.value = f * m; k.gain.setValueAtTime(a, t); k.gain.exponentialRampToValueAtTime(a * .02, t + 4.5 / m); o.connect(k); k.connect(g); o.start(t); o.stop(t + 4.6); } g.connect(this.mus); g.connect(this.musR); }
  rumble() { if (!this.on) return; const c = this.c, t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; s.loop = true; s.playbackRate.value = .3; b.type = 'lowpass'; b.frequency.setValueAtTime(70, t); b.frequency.linearRampToValueAtTime(190, t + 3); b.frequency.linearRampToValueAtTime(60, t + 10); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.55, t + 3); g.gain.exponentialRampToValueAtTime(.001, t + 11); s.connect(b); b.connect(g); g.connect(this.master); g.connect(this.rev); s.start(t); s.stop(t + 11); }
  // a falling body: thuds in snow, harder knocks on rock, bones and bindings
  grain(t, dur, type, f, q, vol, rate = 1) { const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; s.playbackRate.value = rate; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .002); g.gain.exponentialRampToValueAtTime(.0005, t + dur); s.connect(b); b.connect(g); g.connect(this.blow); s.start(t, Math.random() * 3); s.stop(t + dur + .02); }
  knock(t, f0, f1, dur, vol, type = 'sine') { const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * .7); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .003); g.gain.exponentialRampToValueAtTime(.0005, t + dur); o.connect(g); g.connect(this.blow); o.start(t); o.stop(t + dur + .02); }
  hit(k, f) {
    if (!this.on || this.c.state !== 'running') return; const t = this.c.currentTime + .005; this.blow = this.c.createGain(); this.blow.gain.value = { chatter: 6, thud: 1.7, rock: 1.7, clack: 5, snap: 2.6, crunch: 3.4 }[k]; this.blow.connect(this.vox); const r = (a, b) => a + Math.random() * (b - a);
    if (k === 'chatter') { this.grain(t, .035 + f * .03, 'bandpass', r(300, 520), 1.6, f * .55); this.grain(t, .02, 'bandpass', r(1500, 2600), 3, f * .30); if (f > .5) this.knock(t, r(95, 130), 55, .07, f * .22); }
    else if (k === 'thud') { this.knock(t, r(105, 135), 38, .26, .5 + f * .9); this.grain(t, .16 + f * .12, 'lowpass', 420 + f * 500, .7, .5 + f * .9); this.grain(t + .03, .30, 'bandpass', 1500, .6, .10 + f * .22); if (f > .45) this.breath(t + .05, false, .30, .22 + f * .25); }
    else if (k === 'rock') { this.knock(t, r(150, 210), 44, .24, .7 + f); this.grain(t, .06, 'bandpass', r(900, 1500), 1.4, 1 + f); this.grain(t, .20, 'lowpass', 700, .8, .7 + f); for (let i = 0; i < 5; i++) this.grain(t + r(.06, .5), .03, 'bandpass', r(1800, 4200), 5, r(.1, .4)); if (f > .35) this.breath(t + .05, false, .28, .3 + f * .25); }
    else if (k === 'clack') { this.grain(t, .03, 'bandpass', 3100, 6, 1.1); this.knock(t, 1250, 900, .06, .16, 'triangle'); this.grain(t + .045, .04, 'bandpass', 2200, 5, .8); }
    else { const n = k === 'snap' ? 5 : 11; if (k === 'snap') { this.grain(t, .022, 'bandpass', r(1700, 2300), 2, 3.2); this.knock(t, r(420, 560), 130, .07, .7, 'triangle'); this.grain(t + .012, .05, 'bandpass', r(700, 1000), 3, 2.4); } for (let i = 0; i < n; i++) this.grain(t + .03 + i * r(.012, .026), r(.012, .035), 'bandpass', r(500, 2600), r(2, 6), r(.6, 1.7) * (1 - i / n * .6)); this.knock(t, 90, 40, .2, .6); }
  }
  update(o) { // {speed, slip, edge, air, rock, alt, exert, cloud, held, reveal, inside}
    if (!this.on || this.c.state !== 'running') return; const c = this.c, t = c.currentTime, set = (p, v, k = .12) => p.setTargetAtTime(v, t, k), gust = .5 + .5 * Math.sin(t * .23) * Math.sin(t * .37 + 1) + .2 * Math.sin(t * 1.7);
    const hi = Math.min(1, Math.max(0, (o.alt - 6000) / 2600)), v = Math.min(1, o.speed / 24);
    set(this.w1.g.gain, .10 + hi * .20 * (.5 + gust * .6) + v * .38, .3); set(this.w1.b.frequency, 190 + gust * 150 + v * 700, .3); set(this.w2.g.gain, hi * .10 * gust + v * .13 + o.cloud * .06, .4); set(this.w2.b.frequency, 480 + gust * 420 + v * 500, .5); set(this.w3.g.gain, hi * .030 * Math.max(0, gust - .3) + v * .04, .4); set(this.w3.b.frequency, 1100 + gust * 800, .6);
    const on = o.air || o.held ? 0 : 1, sl = Math.min(1, Math.abs(o.slip) / 5 + o.edge * .1);
    set(this.s1.g.gain, on * (Math.min(1, o.speed / 9) * .15 + sl * .42), .05); set(this.s1.b.frequency, 520 + v * 1300 + sl * 700, .08); set(this.s2.g.gain, on * (v * .09 + sl * .16), .05); set(this.s3.g.gain, on * o.rock * Math.min(1, o.speed / 3) * 1.3, .05);
    // breath: slow and laboured up high, quicker with effort, faint lower down
    if (t > this.nextB - .1) { const e = Math.min(1, o.exert * .8 + hi * .45), T = Math.max(t, this.nextB), d = (this.inh ? 1.25 : 1.6) * (1 - e * .48), vol = (.035 + hi * .16 + e * .10) * (o.inside ? 1 : .42); this.breath(T, this.inh, d, vol); this.nextB = T + d * (this.inh ? 1.0 : 1.12) + (this.inh ? .04 : .22 * (1 - e)); this.inh = !this.inh; this.onBreath && !this.inh && this.onBreath(d); }
    if (hi > .35 && o.exert > .25 && t > this.nextH) { const g = c.createGain(), s = c.createOscillator(); s.frequency.setValueAtTime(62, t); s.frequency.exponentialRampToValueAtTime(34, t + .16); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.22 * o.exert, t + .02); g.gain.exponentialRampToValueAtTime(.0005, t + .22); s.connect(g); g.connect(this.master); s.start(t); s.stop(t + .25); this.beat = !this.beat; this.nextH = t + (this.beat ? .22 : .62 - o.exert * .16); }
    // score
    if (t > this.nextM - .3) { const C = [[38, 57, 62, 66, 69], [35, 54, 62, 66, 73], [43, 55, 59, 66, 74], [40, 52, 59, 67, 74], [38, 57, 64, 66, 73], [31, 55, 62, 69, 71], [33, 57, 61, 64, 76]], h = C[this.ch % C.length], T = Math.max(t, this.nextM), D = 13; const f = n => 440 * 2 ** ((n - 69) / 12), lift = Math.min(1, o.reveal);
      this.tone(T, f(h[0]), D + 3, .11, 'triangle', 340, 3); h.slice(1).forEach((n, i) => this.tone(T + i * .5, f(n), D + 2, .030 + .014 * lift, 'sawtooth', 700 + 1500 * lift, 4.5)); if (lift > .5) this.tone(T + 1, f(h[3] + 12), D, .022, 'triangle', 2600, 5); this.chord = h; this.ch++; this.nextM = T + D; }
    if (t > this.nextP && this.chord) { const n = this.chord[1 + Math.floor(Math.random() * 4)] + 12; const f = 440 * 2 ** ((n - 69) / 12); this.pluck(t + .02, f, .055); if (Math.random() < .5) this.pluck(t + .75, f * (Math.random() < .5 ? 1.5 : 1.3348), .035); this.nextP = t + 2.8 + Math.random() * 5; }
  }
}
