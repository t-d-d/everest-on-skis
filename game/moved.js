// The snow his skis move, and where it goes. It follows from how they lie across his way, how deep they are in it and how hard he presses. His track, the spray, the snow that slides away below him and the sound of it all go by this, so they always agree.
// It is only looked at and heard: nothing in here changes where he goes
const SKI = { long: 1.7, wide: 0.09 }, // m, each
  CUT = 0.012, // m: how deep an edge goes into firm snow under his own weight
  RUNS = 0.25; // how much of the snow under a ski that runs straight is pushed aside. The rest is pressed down where it lies

// lies: how far they lie across his way, 0 (they run along it) to 1. wide: how wide a strip they go over, m, and deep: how deep, m
// much: how much snow they push out of it, m3 a second, and row: how much of it for each metre he goes, m2. side: where it goes, -1 to their left, 1 to their right. across: how fast they go sideways, m/s
// scrapes: how much of it they scrape off sideways, m3 a second
export const NONE = Object.freeze({ lies: 0, wide: 0, deep: 0, much: 0, scrapes: 0, row: 0, side: 0, across: 0 });

// along, across: how fast his skis go, the way they point and to their right. press: how hard he presses on the snow, in times his weight. sink: how deep he stands in it. slick: how much of it is ice
export function moved({ along, across, press, sink, slick }) {
  const v = Math.hypot(along, across);
  if (v < 0.2) return NONE;
  const lies = Math.abs(across) / v,
    wide = SKI.long * lies + 2 * SKI.wide * (1 - lies),
    // on its edge a ski cuts narrow and deep. Across his way it planes a wide strip, and thinner
    edge = CUT * press * (1 - 0.92 * slick) * (1 - 0.45 * lies),
    deep = Math.max(edge, sink),
    row = wide * deep * (lies + RUNS * (1 - lies));
  return { lies, wide, deep, much: row * v, scrapes: wide * deep * lies * v, row, side: Math.sign(across), across: Math.abs(across) };
}
// down and sliding he ploughs through it with all of himself, on both sides of him
export function ploughed(v, soft, slick) {
  if (v < 0.2) return NONE;
  const wide = 0.5,
    deep = (0.02 + soft * 0.12) * (1 - 0.92 * slick),
    much = wide * deep * v;
  return { lies: 1, wide, deep, much, scrapes: much, row: wide * deep, side: 0, across: 0 };
}
// so much of it that you see and hear no more of it if there is more: 0 to 1
export const fills = (much, half) => 1 - 2 ** (-much / half);
