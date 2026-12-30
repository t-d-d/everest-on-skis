// A plain, made-up hill in place of a mountain: one steepness, one kind of snow, and nothing else on it. It answers what core.js answers, so that skier.js can be run on it by itself, without a browser (test/slopes.mjs)
export { ss, vn } from '../game/math.js';
import { SET } from '../game/day.js';
export const DEEP = SET.soft.depth;
export const T = {};
export const out = { carve: 0, raw: 0, over: 0, row: 0, deck: 0, roof: 1e9 };
// slope: degrees. face: which way it falls, rad (0 north, clockwise). soft, slick, crust: 0 to 1. rough: 0 smooth, 1 ordinary wind-packed snow. rock: how much of it is bare stones, 0 to 1. Any of the last five can be a function of how far down the hill, m
export const hill = {};
export const lay = q => Object.assign(hill, { slope: 20, face: 0, soft: 0, slick: 0, crust: 0, rough: 0, rock: 0 }, q);
lay();
const down = (x, z) => x * Math.sin(hill.face) - z * Math.cos(hill.face),
  of = k => (x, z) => (typeof hill[k] === 'function' ? hill[k](down(x, z)) : hill[k]);
export const height = (x, z) => 4000 - down(x, z) * Math.tan(hill.slope / 57.29578);
export const base = height;
export const floor = height;
export const floorNormal = () => {
  const a = hill.slope / 57.29578;
  return { x: Math.sin(a) * Math.sin(hill.face), y: Math.cos(a), z: -Math.sin(a) * Math.cos(hill.face) };
};
export const normal = floorNormal;
export const [softAt, slickAt, crustAt, bumpAt, rockAt] = ['soft', 'slick', 'crust', 'rough', 'rock'].map(of);
export const iceAt = () => 0;
export const routeDist = () => 0;
// what the other files he asks have to say: no water, no walls, nothing drawn, and a fall ends the run
export const wet = () => '';
export const overWall = () => null;
export const figure = () => {};
export class Ragdoll {}
// for test/again.mjs, where he has his real body and falls for real: nothing built stands here, and no rock throws a shadow
export const built = { near: () => [] };
export class RockShade {}
