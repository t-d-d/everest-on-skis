// Cloud: it rolls in and lifts again.
import { MOUNTAIN, DAY } from './day.js';
import { place } from './places.js';
import { G, afar } from './state.js';
import { ss, clamp, lerp } from './math.js';
import { clouds } from './picture.js';
import { terr } from './tiles.js';

const { valley, top } = MOUNTAIN,
  HIGH = top.alt - 1849; // the middle of a passing cloud, before there is a skier for it to pass
const WX = { until: [330, 640], top: top.alt - 919, ...DAY.weather }; // until: how far down the line the cloud beside the summit ridge ends; top: how high it reaches
const BAND = WX.between?.map(place);
export function weather(dt) {
  // clouds roll in and lift again; thickest between the two places the descent names
  G.bankT += dt;
  let t = 0;
  if (G.state === 'play' || G.state === 'scout' || G.state === 'intro') {
    const d = G.maxD,
      c = (G.bankT % 150) / 150;
    const pulse = ss(0.34, 0.46, c) * (1 - ss(0.62, 0.74, c));
    const mid = BAND ? ss(BAND[0].d + 100, BAND[0].d + 700, d) * (1 - ss(BAND[1].d - 200, BAND[1].d + 900, d)) : 0;
    t = G.morning ? pulse * WX.morning : clamp(pulse * WX.passing + mid * WX.band, 0, 0.84);
    G.top = G.morning ? 0 : (1 - ss(...WX.until, d)) * (1 - pulse);
    G.by = lerp(G.skier.p.y + 40, WX.top, G.top);
    t = Math.max(t, WX.ridge * G.top);
  } /* on the summit ridge the cloud lies just below him, as it did that day */ else if (G.state === 'pause') t = G.bank;
  const o = G.bank;
  G.bank += (t - G.bank) * (1 - Math.exp(-dt * 0.5));
  G.reveal = clamp((G.reveal || 0.4) + dt * (o > G.bank && G.bank < 0.5 ? 0.22 : -0.02), 0.15, 1);
  clouds.uniforms.uBank.value = G.bank;
  clouds.uniforms.uBankY.value = G.by || HIGH;
  clouds.uniforms.uDark.value = (G.top || 0) * ss(0.4, 0.8, WX.ridge); // only thick cloud is dark: the sun shines through broken cloud
  const c = clouds.uniforms,
    o2 = afar();
  c.uSeaOut.value = WX.sea[G.morning ? 1 : 0];
  c.uSeaIn.value = valley ? (o2 ? valley.onMap : valley.cloud) : c.uSeaOut.value;
  terr.uniforms.uCloudSh.value = o2 ? 0.35 : clamp(0.35 + G.bank * (1 - (G.top || 0)), 0, 0.9);
}
