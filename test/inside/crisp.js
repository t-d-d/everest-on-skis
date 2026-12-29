// drawn smaller than full size, the picture is sharpened: near to what full size would show, without outlines round things, and at full size not at all
import { start } from './helpers.js';

export default async function (g) {
  const { GL } = await import('/game/render.js'),
    { SHARP } = await import('/game/crisp.js');
  await g.begin(start('camp2'));
  g.state = 'play';
  g.busy = true;
  g.radio.on = false;
  g.cam = 1;
  g.camSnap();
  g.settle(60);
  const o = [],
    say = (good, what) => o.push((good ? '' : 'FAILED ') + what),
    // the picture as light and dark, at a size, sharpened as usual or not at all
    look = (scale, not) => {
      g.scale = scale;
      g.resize();
      const was = SHARP.most;
      if (not) SHARP.most = 0;
      for (let i = 0; i < 3; i++) g.frame(1e-4);
      SHARP.most = was;
      const w = g.W,
        h = g.H,
        px = new Uint8Array(w * h * 4);
      GL.bindFramebuffer(GL.FRAMEBUFFER, null);
      GL.readPixels(0, 0, w, h, GL.RGBA, GL.UNSIGNED_BYTE, px);
      return {
        w,
        h,
        l: Float32Array.from({ length: w * h }, (_, i) => 0.3 * px[i * 4] + 0.59 * px[i * 4 + 1] + 0.11 * px[i * 4 + 2]),
        how: SHARP.now,
      };
    },
    // how much two spots next to each other differ, seen at the size of the screen
    detail = ({ w, h, l }, W, H) => {
      const at = (x, y) => {
        const u = Math.min(w - 1.001, Math.max(0, ((x + 0.5) * w) / W - 0.5)),
          v = Math.min(h - 1.001, Math.max(0, ((y + 0.5) * h) / H - 0.5)),
          i = u | 0,
          j = v | 0,
          a = u - i,
          b = v - j,
          k = j * w + i;
        return (l[k] * (1 - a) + l[k + 1] * a) * (1 - b) + (l[k + w] * (1 - a) + l[k + w + 1] * a) * b;
      };
      let s = 0,
        n = 0;
      for (let y = 1; y < H - 1; y++)
        for (let x = 1; x < W - 1; x++, n++) s += Math.abs(at(x + 1, y) - at(x - 1, y)) + Math.abs(at(x, y + 1) - at(x, y - 1));
      return s / n;
    };
  const full = look(1);
  say(full.how === 0, 'full size: not sharpened');
  const some = [0.95, 0.85, 0.75, 0.6].map(k => look(k).how);
  say(
    some[0] > 0 && some[0] < 0.3 * some[2] && some[1] > some[0] && some[1] < some[2] && some[3] === some[2],
    `comes in little by little: ${some.map(v => v.toFixed(2)).join(', ')} at 95, 85, 75 and 60%`,
  );
  const a = look(0.75, true),
    b = look(0.75),
    [d1, da, db] = [full, a, b].map(p => detail(p, full.w, full.h));
  say(
    db > da * 1.04 && db < d1 * 1.12,
    `at 75%: ${((100 * da) / d1).toFixed(0)}% of the detail without, ${((100 * db) / d1).toFixed(0)}% with`,
  );
  // an outline would be brighter or darker than everything near it. The clouds shimmer from one picture to the next, so two without it are compared as well
  const past = (a, b) => {
    let over = 0;
    for (let y = 1; y < a.h - 1; y++)
      for (let x = 1; x < a.w - 1; x++) {
        let lo = 255,
          hi = 0;
        for (let j = -1; j < 2; j++)
          for (let i = -1; i < 2; i++) {
            const v = a.l[(y + j) * a.w + x + i];
            lo = Math.min(lo, v);
            hi = Math.max(hi, v);
          }
        const v = b.l[y * a.w + x];
        over += Math.max(v - hi, lo - v) > 12;
      }
    return (100 * over) / (a.w * a.h);
  };
  const lines = past(a, b),
    shimmer = past(a, look(0.75, true));
  say(
    lines < shimmer + 0.8,
    `no outlines: ${lines.toFixed(2)}% of the picture is past everything next to it, and ${shimmer.toFixed(2)}% without sharpening`,
  );
  // in thick cloud there is nothing to sharpen, though there are ridges behind it
  const bank = g.bank;
  g.bank = 1;
  g.bankT = 1;
  g.look(0, -0.7); // up into it
  for (let i = 0; i < 40; i++) g.frame(1e-3);
  const c = look(0.75, true),
    d = look(0.75),
    e = look(0.75, true),
    top = p => p.l.subarray(((p.h * 0.7) | 0) * p.w), // the upper part of it, where there is only cloud
    differ = (p, q) => top(p).reduce((s, v, i) => s + (Math.abs(v - top(q)[i]) > 4), 0) / top(p).length;
  say(
    differ(c, d) < differ(c, e) + 0.002,
    `in cloud: ${(100 * differ(c, d)).toFixed(2)}% of the sky differs with it, ${(100 * differ(c, e)).toFixed(2)}% between two without`,
  );
  g.look(0, 0);
  g.bank = bank;
  return o.join('\n');
}
