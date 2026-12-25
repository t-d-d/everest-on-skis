// A second thread, while loading only: fetches the mountain and makes the maps, then ends (helper.js).
import { T, load, carveInit } from './core.js';
import { all, plain } from './maps.js';
const maps = m => {
  postMessage(
    { maps: m },
    Object.values(m)
      .filter(Boolean)
      .map(a => a.buffer),
  );
  close();
};
onmessage = async ({ data }) => {
  postMessage({ hi: 1 });
  if (data === 'plain') return maps(plain());
  try {
    await load(n => postMessage({ got: n }));
    carveInit();
    postMessage({ T }, [T.fm.buffer, ...T.walls.flatMap(w => [w.p.buffer, w.rock.buffer, w.hol.buffer, w.on.buffer])]);
    maps(all());
  } catch (e) {
    postMessage({ fail: String(e) });
  }
};
