// Loads the mountain on a second thread (worker.js), so that the maps are made while the main one gets everything else ready. Where the browser will not start one, or it stops, it is all done here.
import { T, load, adopt, carveInit } from './core.js';
import { all, plain } from './maps.js';
import { DAY } from './day.js';
export async function loadGround(tick) {
  // comes back once the heights are in; `made` holds the maps, or a promise of them
  const threads = [];
  let timer;
  const stop = () => {
    clearTimeout(timer);
    for (const w of threads) w.terminate();
  };
  try {
    let got,
      bad,
      give,
      M = {},
      parts = 0;
    const loaded = new Promise((y, n) => {
        got = y;
        bad = n;
      }),
      made = new Promise(y => {
        give = y;
      });
    loaded.catch(() => {});
    const fail = e => {
      stop();
      bad(new Error(e));
      if (T.line && parts < 2) {
        parts = 2;
        give({ ...plain(), ...all() });
      }
    };
    const heed = ({ data: m }) => {
      if (m.hi) clearTimeout(timer);
      else if (m.got) tick(m.got);
      else if (m.fail) fail(m.fail);
      else if (m.T) {
        adopt(m.T);
        got();
        timer = setTimeout(() => fail('the maps did not come'), 15000);
      } else if (m.maps) {
        Object.assign(M, m.maps);
        if (++parts === 2) {
          clearTimeout(timer);
          give(M);
        }
      }
    };
    timer = setTimeout(() => fail('it did not start'), 12000);
    for (const job of ['plain', 'ground']) {
      const w = new Worker(new URL('worker.js?' + DAY.k, import.meta.url), { type: 'module' });
      threads.push(w);
      w.onmessage = heed;
      w.onerror = e => fail(e.message || 'no second thread');
      w.postMessage(job);
    }
    await loaded;
    return { made };
  } catch (e) {
    console.warn('One thread only:', e);
    stop();
    await load(tick);
    carveInit();
    return { made: { ...plain(), ...all() } };
  }
}
