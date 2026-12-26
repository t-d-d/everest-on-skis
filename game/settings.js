// The numbers that decide what the snow is like and how it skis, for every mountain and every day. Change one here and it changes everywhere, on the ground and in the picture alike.
// To change one for one mountain or for one descent only, give it there: settings: { crust: { ragged: [0.3, 0.3] } }. A name that is not in this list is refused, so a slip of the pen shows at once.
export const SETTINGS = {
  // Deep soft snow. How much there is at each height is up to the descent (snow.soft); these say how the shape of the ground moves it about
  soft: {
    hollow: 0.16, // more for each metre a spot lies below the ground within 25 m, and less if it stands above it
    basin: 0.022, // the same, against the ground within 90 m
    wind: 0.38, // less on a slope the wind blows at, more on the sheltered side
    patches: [0.75, 0.38], // how strongly chance breaks it up: patches of about 200 m, and of about 60 m
    steep: [1.15, 1.75], // it slides off slopes from this steep to this steep (1 is 45 degrees)
    depth: 0.52, // metres he sinks into the softest snow, standing
    // How fast his tips go under, and he with them: for leaning into a hard turn with Go held, for braking hard at speed, and for running out of firm snow into soft
    tips: { lean: 1.95, brake: 1.35, run: 1.7 },
    rise: [0.55, 2], // how fast they come up again: by themselves, and on top of that for pulling back
  },
  // Bare ice. How much there is at each height is up to the descent (snow.ice)
  ice: {
    bulge: 0.1, // more for each metre a spot stands above the ground round it. This and the next two count only above the height where the sun melts the surface
    wind: 0.25, // more on a slope the wind blows at
    steep: 0.22,
    sun: 0.7, // lower down: melted by day and frozen by night
    edge: [0.32, 0.58], // from hardly any to nothing but ice. Close together: sharp edges
    ragged: [0.5, 0.7], // how strongly chance roughens its edge: about 90 m, and about 30 m
  },
  // Breakable crust. How likely it is at each height is up to the descent (snow.crust)
  crust: {
    wind: 0.45, // more on a slope the wind blows at
    sun: 0.5, // lower down, more where the sun has been
    steep: [1.0, 1.4],
    depth: [0.03, 0.16, 0.56, 0.82], // it lies on soft snow this deep (0 to 1): comes in from the first to the second, goes out from the third to the fourth
    edge: [0.4, 0.58],
    ragged: [0.6, 0.5],
    strain: { turn: 1.7, brake: 1.9, stop: 2.5, landing: 0.4 }, // how fast each of these breaks it. At 1.7 a full turn at speed takes 0.6 seconds
    mend: 1.3, // how fast the strain goes again when he eases off
    up: 0.55, // seconds of easing off before he is back on top of it
    tips: 2.1, // how fast his tips catch if he goes on forcing it when he is through
  },
  // How rough the surface skis. 1 is ordinary wind-packed snow. Speed limits, grip, hops, sound and shake all follow from it
  bumps: { rock: 0.8, glacier: 0.3, carved: 0.5, soft: -0.55, ice: -0.35 },
  // Speeds in m/s on ordinary snow: the skis start to chatter, start to leave the ground, and are past holding
  speed: { chatter: 9.7, hop: 14.2, wild: 22.5 },
  // Thin air slows him on foot: from the first height to the second, in metres, by up to this much
  air: { from: 5300, to: 8800, slows: 0.4 },
  // On foot, with his skis on his back
  walk: {
    pace: 2.4, // m/s on level firm snow. A little faster than people walk, so that it never takes long
    stands: { snow: 52, rock: 8, ice: 14 }, // the steepest he can stand on, in degrees: on snow, so much more on rock, so much less on ice
    change: 1.3, // seconds to take his skis off, or put them on
  },
};

// The settings with changes made to them, from the most general to the most particular
export function tuned(base, ...changes) {
  let out = base;
  for (const c of changes) if (c) out = merge(out, c, '');
  return out;
}
function merge(a, b, at) {
  const out = { ...a };
  for (const k in b) {
    if (!(k in a)) throw new Error(`There is no setting called ${at}${k}`);
    out[k] = isPlain(a[k]) ? merge(a[k], b[k], at + k + '.') : b[k];
  }
  return out;
}
const isPlain = v => !!v && typeof v === 'object' && !Array.isArray(v);
// what a file gives, filled up with the defaults
export const filled = (base, given) => {
  const out = { ...base };
  for (const k in given) out[k] = isPlain(base[k]) && isPlain(given[k]) ? filled(base[k], given[k]) : given[k];
  return out;
};
