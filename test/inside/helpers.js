// What the scripts in this folder share. They run inside the page, with the game stopped (g.manual), and say what they measured.
const g = window.__g;
// put him down facing just that way, also straight down a slope (place() itself turns him across it)
export const face = (x, z, y) => {
  const s = g.skier;
  s.place(x, z, y);
  s.yaw = y;
  s.aim = null;
};
export const go = (d, am, cam, bank, yawOff = 0) => {
  g.fade = 1;
  g.busy = false;
  g.morning = am;
  g.maxD = d;
  const a = g.along(d),
    b = g.along(d + 14);
  const s = g.skier;
  face(a[0], a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1])) + yawOff);
  g.path = [];
  g.stats = { t0: 0, max: 0, falls: 0, off: 0, dist: 0, top: s.p.y };
  g.seen = new Set(g.PLACES.map(p => p.k));
  g.focus = s.p;
  g.state = 'play';
  document.body.dataset.state = 'play';
  g.routeM.forEach(m => (m.visible = false));
  s.g.visible = true;
  g.cam = cam;
  g.bank = bank;
  g.camSnap();
  s.held = false;
  g.scale = 0.8;
  g.resize();
};
export const run = (n, dt = 0.033) => {
  for (let i = 0; i < n; i++) g.frame(dt);
};
export const lite = async (n, k) => {
  const o = g.resize;
  for (let i = 0; i < n; i++) {
    for (const q in g.K) g.K[q] = 0;
    Object.assign(g.K, k ? k(i) || {} : {});
    g.sim(0.033);
  }
};
export const q = () => {
  return { leaf: Math.min(...g.live().map(c => c.s)), n: g.live().length, all: g.chunks.size, sp: g.skier.speed };
};
export const set = () => {
  const t = performance.now();
  g.settle(60);
  return Math.round(performance.now() - t);
};
// a place he can start from: that one, or where this descent has none of that name, its second start
export const start = k => (g.PLACES.find(p => p.k === k) ?? g.PLACES.filter(p => p.grade)[1]).k;
// everyone back to where they belong, as if he set off d metres down the climbing route
export const crewFrom = (morning, d) => {
  const [x, z] = g.along(d, g.T.climb);
  g.crew.reset(morning, { x, z });
};
