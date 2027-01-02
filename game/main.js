// The game: loads the mountain, puts everything together, and draws frame after frame.
import * as THREE from 'three';
import { G, centre, timed } from './state.js';
import { cam, V3, scene, R, cv } from './render.js';
import { hdrInit } from './hdr.js';
import { sky, U, sunStep, lights, shadowInit, skyInit, lampsInit, shadowGround, torch } from './light.js';
import { windStep, plumes, wispInit } from './wind.js';
import { flakesStep, flakes, particles, sprayShow } from './snowfall.js';
import { fills } from './moved.js';
import { sluff, sluffStep, sluffShow } from './sluff.js';
import { picture, resize, pictureInit, cloudShape, rt } from './picture.js';
import { terr, terrain, live, settle, chunks, groundLook, groundMaps } from './tiles.js';
import { MOUNTAIN } from './day.js';
import { clamp, ss } from './math.js';
import { iceAt, height, along, progress, T } from './core.js';
import { radio, snd } from './voice.js';
import { advance, between, hop, skis, flying, setOff } from './run.js';
import { TICK } from './steps.js';
import { blend, unblend } from './between.js';
import { camera, setCam, nextCam, nthCam, snap, shotList, HEAD, GOGGLES } from './cameras.js';
import { scoutCam, scoutEnd, shotCam, shot, SHOT, scout, shotSkip } from './shots.js';
import { opening, flyCam, flySkip, flight } from './fly.js';
import { overview, labels, zoomBy, mapZoom, mapSlide } from './overview.js';
import { weather } from './weather.js';
import { ribbonStep, ribbonInit } from './path.js';
import { $ } from './dom.js';
import { inp, readInput, look, K, act } from './input.js';
import { clock, tune, Q } from './speed.js';
import { begin, map, menu, landed, finish, pause, recover, canHurry, hurry } from './flow.js';
import { PLACES, STARTS, clockFor, measurePlaces } from './places.js';
import { titles, buttons } from './ui.js';
import { loadGround } from './helper.js';
import { ridgeInit } from './ridge.js';
import { Skier } from './skier.js';
import { Boulders } from './ragdoll.js';
import { trackInit } from './track.js';
import { printsInit } from './prints.js';
import { troddenInit } from './trodden.js';
import { camps } from './camps.js';
import { liftsInit, liftsStep } from './lifts.js';
import { railwayInit, railwayStep } from './railway.js';
import { wallsInit } from './walls.js';
import { waterInit, waterStep } from './water.js';
import { treesInit, treesStep } from './trees.js';
import { People, bootTrack } from './people.js';
import { surpriseInit, surpriseShow } from './surprise.js';
import { wands } from './wands.js';
import { ropes } from './rope.js';
import { routeLines } from './maplines.js';

let ridgeStep;
// one picture: put everything in its place, then draw
export function draw(dt) {
  const { skier } = G;
  cam.updateMatrixWorld();
  sky.position.copy(cam.position);
  if (skier.g.visible) skier.pose(false);
  skier.show();
  sprayShow(G.behind);
  sluffShow(G.behind);
  surpriseShow();
  torch(skier);
  shadowOf(skier);
  windStep(dt);
  flakesStep(dt);
  ridgeStep(cam.position, flakes.material.uniforms.uPx.value);
  G.boots?.step(cam.position);
  picture(dt);
}
// his own soft shadow on the snow: three rounded sticks, for the legs, the body and the skis
function shadowOf(skier) {
  const c = terr.uniforms.uCap.value,
    up = n => n.getWorldPosition(new V3());
  if (!skier.g.visible) return c.forEach(c => (c.w = 0));
  const a = up(skier.hip),
    h = up(skier.head),
    p = skier.p;
  c[0].set(p.x, p.y + 0.15, p.z, 0.15);
  c[1].set(a.x, a.y, a.z, 0);
  c[2].set(a.x, a.y, a.z, 0.21);
  c[3].set(h.x, h.y, h.z, 0);
  // the skis where they really are, on his feet or on his back: one stick between the two
  const s = skier.rag
    ? [skier.rag.P[11].p, skier.rag.P[12].p]
    : [-0.8, 0.8].map(z => {
        const [l, r] = skier.skis.map(k => k.localToWorld(new V3(0, 0.05, z)));
        return l.lerp(r, 0.5);
      });
  c[4].set(s[0].x, s[0].y, s[0].z, 0.13);
  c[5].set(s[1].x, s[1].y, s[1].z, 0);
}
// how much the wind howls at a height, 0 to 1. On the start screen and the map: a little
const [CALM, HOWL] = MOUNTAIN.heights.howl;
const QUIET = Math.min(1, 0.2 + MOUNTAIN.world.air); // thin air carries little sound
const howl = y => clamp(((y ?? CALM + 800) - CALM) / (HOWL - CALM), 0, 1);
// is the ice here heard to creak and fall?
const { creaks } = MOUNTAIN.glacier;
const creaking = p => (creaks ? p.y > creaks[0] && p.y < creaks[1] : iceAt(p.x, p.z) > 0.3);
// the run goes on, and from here until unblend he stands where he is to be drawn. By the clock of a test every picture is due on a step, and he is drawn as he is
function play(dt) {
  unblend(G.skier);
  const d = G.state === 'play' ? advance(dt) : 0,
    k = (G.smooth ?? !G.manual) ? between() : 1;
  blend(G.skier, k);
  G.behind = (1 - k) * TICK;
  if (G.state === 'play') camera(d);
}
function frame(dt) {
  U.uTime.value += dt;
  radio.tick(dt);
  const { state } = G;
  play(dt);
  if (state === 'scout') scoutCam(dt);
  else if (state === 'intro')
    shotCam(G.manual ? dt : Math.min(0.25, G.raw || dt)); /* true time, so a slow phone does not get a slow shot */
  else if (state === 'fly' || state === 'wait') flyCam(G.manual ? dt : Math.min(0.25, G.raw || dt));
  else if (state === 'pause') {
    if (G.skier.speed < 0.8) camera(dt); // you can look round. If he was moving, the picture stands still as well
  } else if (state !== 'play') overview(dt);
  if (state !== 'play' && state !== 'pause') G.crew.go(dt, G.skier, false);
  G.crew.show(dt, G.skier, cam.position, U.uSun.value);
  for (const v of G.crew.claps.splice(0)) if (v > 0.02 && G.state !== 'pause') snd.clap(v);
  weather(dt);
  ribbonStep(dt);
  sunStep(false);
  liftsStep(U.uTime.value, rt.height);
  railwayStep(state === 'play' ? 0 : dt, U.uTime.value, rt.height);
  waterStep(dt, cam);
  treesStep();
  lights(dt);
  terrain(G.state === 'play' ? 3 : 9, G.state === 'play');
  draw(dt);
  labels();
  if (G.state === 'play') {
    G.keysT = Math.max(0, G.keysT - dt);
    $('keys').classList.toggle('on', G.keysT > 0); // every frame: the time may also be set to nothing from outside
  }
  const s = G.skier,
    near = ['wait', 'fly', 'menu'].includes(G.state) ? 0 : G.state === 'intro' && shot ? ss(0.45, 1, shot.t / SHOT) : 1; // how near to him you are: in the opening shot his breath comes up as the camera closes in
  snd.watch(G.state !== 'pause');
  snd.update({
    near,
    breath: s.lost || (s.fall && (s.rag || !s.downT)) ? 0 : near,
    gust: G.gust * QUIET,
    hush: MOUNTAIN.quiet,
    hard: s.air || s.fall ? 0 : MOUNTAIN.ridges * (1 - s.soft),
    speed: G.state === 'play' ? s.speed : 0,
    scrapes: Math.max(fills(s.moved.scrapes, 0.04), s.slick * Math.min(1, s.moved.across / 5)), // ice he hardly marks, and it is loud
    air: s.air > 0.05,
    rock: s.stony,
    soft: s.air || s.fall ? 0 : s.soft,
    under: Math.min(1, s.dive),
    slick: s.air ? 0 : s.slick,
    crust: s.air || s.fall ? 0 : s.crust * (1 - s.gone),
    high: howl(G.state === 'play' || G.state === 'intro' ? s.p.y : G.state === 'fly' ? cam.position.y : null),
    exert: s.exert,
    cloud: G.bank * (1 - (G.top || 0)),
    held: s.held || s.foot || G.state !== 'play',
    reveal: G.reveal || 0.3,
    inside: G.cam === HEAD || G.cam === GOGGLES,
    stop: !!inp.stop,
    ice: G.state === 'play' && creaking(s.p),
  });
  unblend(s);
}
let last = 0;
function loop(t) {
  requestAnimationFrame(loop);
  if (G.manual || document.hidden) {
    last = t;
    return;
  }
  const raw = t - last;
  if (G.state === 'pause' && raw < 45) return;
  /* only the clouds move behind the pause screen */ last = t;
  const dt = Math.min(0.05, raw / 1000);
  G.raw = raw / 1000;
  clock(raw);
  tune(Math.min(0.25, raw / 1000));
  frame(dt);
}
Object.defineProperty(G, 'PLACES', { get: () => PLACES }); // they change with his way
Object.assign(G, {
  THREE,
  readInput,
  camera,
  centre,
  look: (x, y) => {
    if (x !== undefined) {
      look.x = x;
      look.y = y;
    }
    return { x: look.x, y: look.y };
  },
  lamp: () => terr.uniforms.uLamp.value.w,
  tune,
  pace: Q,
  clock,
  weather,
  sluffStep,
  lights,
  tiles: () => live,
  windStep,
  shotCam,
  shot: () => shot,
  draw,
  sim: dt => {
    U.uTime.value += dt;
    radio.tick(dt);
    if (G.state === 'play') play(dt);
    unblend(G.skier);
    weather(dt);
  },
  frame,
  settle,
  sunStep,
  begin,
  setOff,
  setCam,
  map,
  scout,
  menu,
  skier: null,
  cam3: cam,
  U,
  STARTS,
  K,
  inp,
  height,
  along,
  progress,
  T,
  resize,
  chunks,
  live: () => live,
  finish,
  flight,
  clockFor,
  camSnap: () => {
    snap();
  },
});

// ---- boot --------------------------------------------------------------------------------
Object.assign(act, {
  nextCam,
  nthCam,
  canHurry,
  hop,
  skis,
  flying,
  hurry,
  scout,
  back: scoutEnd,
  map,
  pause,
  recover,
  zoomBy,
  mapZoom,
  mapSlide,
  skip: () => (G.state === 'fly' ? flySkip() : shotSkip()),
});
async function boot() {
  let got = 0;
  const sounds = Promise.all([radio.load(), snd.load()]);
  titles();
  const maps = await loadGround(n => {
    got += n;
    $('bar').style.width = Math.min(100, (got / MOUNTAIN.download) * 100) + '%';
    $('msg').textContent = `Loading the mountain, ${(got / 1e6).toFixed(1)} MB`;
  });
  await sounds;
  T.top = height(MOUNTAIN.top.x, MOUNTAIN.top.z, 1);
  $('msg').textContent = 'Raising the terrain';
  await new Promise(r => setTimeout(r, 30));
  measurePlaces();
  shotList();
  // the mountain
  shadowInit();
  groundLook();
  ridgeStep = ridgeInit(scene, terr);
  plumes();
  wispInit();
  skyInit();
  pictureInit();
  hdrInit(cv, R.getContext().drawingBufferColorSpace);
  lampsInit();
  // what is on it
  const skier = (G.skier = new Skier(scene));
  skier.rocks = new Boulders(scene);
  skier.place(PLACES[0].x, PLACES[0].z, 0);
  particles();
  sluff();
  trackInit();
  troddenInit();
  printsInit();
  ribbonInit();
  camps();
  liftsInit();
  wallsInit();
  waterInit();
  railwayInit();
  treesInit();
  G.crew = new People(scene);
  G.boots = bootTrack(scene, G.crew);
  surpriseInit(scene);
  wands();
  ropes();
  routeLines();
  const m = await maps.made;
  T.detail = m.detail;
  shadowGround(m.shade);
  groundMaps(m);
  if (matchMedia('(pointer:coarse)').matches) terr.uniforms.tD.value.anisotropy = 2; // seen at a flat angle a pattern is read up to so many times. The ground reads this one a dozen times over, and 8 took a quarter of the whole picture's time. The drawing is finer for it, which shows more
  cloudShape(m.noise);
  resize();
  addEventListener('resize', resize);
  snd.onBreath = () => {
    G.fog = 1;
  };
  buttons();
  // draw everything once now, so nothing has to be got ready in the middle of a run
  R.setRenderTarget(rt);
  R.compile(scene, cam);
  ridgeStep.warm(() => R.render(scene, cam));
  R.setRenderTarget(null);
  menu();
  overview(0.016);
  settle(60);
  const fly = opens();
  if (!fly) $('load').classList.add('gone');
  G.ready = true;
  requestAnimationFrame(t => {
    last = t;
    loop(t);
  });
  if (timed) (await import('./speedtest.js')).speedTest();
  if (!fly) return;
  if (fly === 'short') await opening(null, true);
  else await opening(() => snd.start());
  $('load').classList.add('gone');
  landed();
}
// the flight comes each time the game is opened, and a short one when he goes from one descent to another. None for who has asked for less movement
function opens() {
  let again = false;
  try {
    again = sessionStorage.getItem('chosen');
    sessionStorage.removeItem('chosen');
  } catch {}
  if (timed || again === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  return again ? 'short' : true;
}
boot().catch(e => {
  console.error(e);
  $('msg').textContent = 'The mountain did not load: ' + e.message + '. Reload to try again.';
});
