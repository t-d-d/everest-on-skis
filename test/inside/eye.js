// His eye gets used to the light: brighter in the shade, a little darker in full sun, quicker into the light than into the shade, never in jumps, and not at all on the start screen
import { final } from '/game/picture.js';
import { go } from './helpers.js';

export default async function (g) {
  const o = [],
    say = (good, what) => o.push((good ? '' : 'FAILED ') + what),
    by = () => final.uniforms.uExp.value,
    // the light is read back from the graphics card a moment later, so let it arrive
    run = async (secs, each = () => {}) => {
      for (let i = 0; i < secs * 10; i++) {
        g.draw(0.1);
        await new Promise(r => setTimeout(r, 1));
        each(i / 10);
      }
    },
    put = d => {
      go(d, false, 3, 0);
      g.setCam(3);
      g.camSnap();
      g.sunStep(true);
      g.frame(1e-4); // brings the camera to him
      g.settle(6);
      g.busy = true;
    };
  const { x, z } = g.PLACES.at(-1),
    end = g.progress(x, z).d,
    spots = [];
  for (let i = 0; i < 8; i++) {
    const d = end * (0.05 + (i / 7) * 0.9);
    put(d);
    g.opt.eye = false;
    g.draw(0.05);
    const rule = by();
    g.opt.eye = true;
    await run(0.6);
    spots.push({ d, rule, eye: by() / rule });
  }
  spots.sort((a, b) => a.eye - b.eye);
  const sun = spots[0],
    shade = spots.at(-1);
  say(
    shade.eye > 1.1 && shade.eye < 1.75,
    `at ${shade.d.toFixed(0)} m, the darkest place, the picture is ${shade.eye.toFixed(2)} times as bright`,
  );
  say(sun.eye > 0.78 && sun.eye < 1.05, `at ${sun.d.toFixed(0)} m, the brightest place, ${sun.eye.toFixed(2)} times`);
  // from one to the other as if he had skied there
  const change = async (from, to) => {
    put(from.d);
    g.opt.eye = false;
    g.draw(0.05);
    g.opt.eye = true;
    // used to the first place before he leaves it. On a busy computer the first look takes a while to arrive, and until it has, wherever he is counts as the first
    for (let i = 0; i < 60 && Math.abs(by() / from.rule / from.eye - 1) > 0.05; i++) {
      await run(0.2);
      await new Promise(r => setTimeout(r, 50));
    }
    put(to.d);
    let was = by() / to.rule,
      half = 0,
      jump = 1;
    const mid = Math.sqrt(from.eye * to.eye);
    was = null;
    await run(to.eye > from.eye ? 9 : 4, t => {
      const e = by() / to.rule;
      if (was) jump = Math.max(jump, e / was, was / e);
      was = e;
      if (!half && (e - mid) * (to.eye - mid) > 0) half = t;
    });
    return { half, jump, end: was };
  };
  const light = await change(shade, sun),
    dark = await change(sun, shade);
  say(light.half > 0.3 && light.half < 1.5, `half-way used to the light after ${light.half.toFixed(1)} s`);
  say(dark.half > 1.3 && dark.half < 4 && dark.half > light.half * 1.5, `half-way used to the shade after ${dark.half.toFixed(1)} s`);
  say(Math.abs(dark.end / shade.eye - 1) < 0.07, 'and all but the last of it in 9');
  say(
    Math.max(light.jump, dark.jump) < 1.08,
    `never more than ${((Math.max(light.jump, dark.jump) - 1) * 100).toFixed(1)}% in a tenth of a second`,
  );
  g.menu();
  g.frame(0.05);
  const a = by();
  await run(1);
  say(by() === a, 'the start screen does not change');
  return o.join('\n');
}
