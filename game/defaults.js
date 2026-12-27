// What a mountain is taken to be like until its own file says otherwise, and the list of everything that file may say.
// Whatever is null here is something a mountain may simply not have: then there is none of it, and nothing else changes.
// Heights are in metres. A pair of heights [a, b] is where something begins and where it is complete.
export const defaults = ({ top, thaw }) => {
  const below = m => top.alt - m; // so many metres below the summit
  return {
    // --- must be given: k (the name of its folder), name, descents, lat, lon, top { x, z, alt }, wind [x, z] (the way it blows, length 1), thaw { warm, cold } (how high the sun melts the surface on a fine afternoon, in the warmest and the coldest week)
    about: '', // one line about it, for the front page and for links sent to somebody
    stage: null, // a word beside its name, such as 'Early access', for one that is not finished
    hidden: false, // left off the front page: only somebody with the link finds it
    cover: null, // where its picture is taken from (test/cover.js): from: which side, in degrees, 0 north and 90 east. away: how far from the top. up: how far above it. at: looking so far above it. wide: the angle of the lens
    from: 0, // no snow map below this height
    store: [7, 0], // how the height maps are kept: so many steps a metre, counted from this height. The same as in build.json

    // What is different on another planet. dust: the colour of what lies there in place of snow, 0 to 1 in red, green, blue. sky: colours straight up, along the horizon, and round a low sun; haze: how much thicker the air looks than here; sun: its colour.
    // hold: how well edges hold, as if things weighed this much. air: how much the air slows him, 1 on Earth. suit: he wears a spacesuit
    world: { gravity: 9.81, hold: 9.81, air: 1, dust: null, sky: null, suit: false },
    // On a mountain for playing on: he can hop and do tricks in the air, and once in a long while something odd happens. A serious one has none of that. float: how much of his weight he feels in the air, 1 is all of it: less gives more time for a trick
    freestyle: false,
    lips: false, // he takes off from every lip and roll he goes over fast, unless he brakes, and lands more easily. Left out, his legs hold him down on all but the sharpest
    float: 1,
    phrases: {}, // what the radio says here in other words than tools/phrases.json
    surveyed: [
      [0, 0],
      [below(2000), below(2000)],
    ], // [height in the game, surveyed height], from low to high, where the satellite model is off. The summit is added by itself
    peaks: [], // other names on the map: { n, alt, x, z }, and on: a descent, if only there
    map: null, // how far the map can be slid: { x: [west, east], z: [north, south] }. null: a little past the line all round
    settings: {}, // changes to game/settings.js for this mountain

    // Shapes measured finer than the satellite's, laid over it, each if there is one: a ridge with its overhanging edge and footpath, steep walls, and patches of ground
    // exact: the patches are fine enough to have every bump there is, so chance adds none of its own
    measured: { ridge: false, walls: [], patches: false, exact: false },

    glacier: {
      flow: { broken: [0, 1], smooth: [0, 1] }, // which way the ice moves, as x and z. Crevasses lie across it
      broken: [2e4, 3e4], // above this the glacier is smooth, whatever the satellite says
      walls: [2e4, 3e4], // above this steep ground is not the side of a block of ice
      ribs: null, // { x, z, w, h }: a corner and a size in 8 m squares, where the satellite saw crevasses, but blurred, and they are sharpened
      schrunds: [], // cracks along the foot of a face, each a list of [x, z]
      creaks: null, // between these heights the ice is heard to creak and fall. null: wherever it is broken
    },

    gold: 0, // how early a sinking sun turns golden. 0: as in the Himalaya, in the last hour. 1: while it is still twice as high
    ridges: 0, // hard ridges cut into the snow by the wind, over and above the usual. 1: everywhere, as on the ice of Antarctica
    halo: 0, // ice crystals in still, very cold air: a ring round the sun, a bright spot either side of it, and glints in the air. 0: none, 1: strong

    valley: null, // where the sea of cloud hangs lower: { x, z, clear: [near, far], cloud, onMap }

    // The colour of the bare rock, 0 to 1 in red, green, blue. The layers are painted on in turn.
    // from [a, b]: comes in from height a to b (a may be the higher one). to: goes out again. much: how strongly. patchy: only in places. on: only on 'patches', 'first patch', 'ridge' (measured ground) or 'low walls'; above: [colour, a, b]: another colour higher up
    // beds: how much it lies in beds, seen from afar. 0: not at all, only broken and cut by gullies. 1: in bands right across the face
    rock: { base: [0.165, 0.15, 0.14], beds: 0.2, layers: [] },

    // Blown snow and wind, which are strongest near the top
    heights: {
      wisps: [below(2849), below(549)],
      drift: [below(2949), below(549)],
      howl: [below(2849), below(249)],
      flakes: [below(2549), below(-51)],
      plumes: { least: below(1849), often: [below(1949), below(849)], long: [below(1949), below(349)] }, // snow streaming off the crests
      frost: [below(1249), below(49)], // on his goggles
      glare: [below(949), below(249)], // the camera stops down for sunlit snow and a thin, dark sky
      glareEnds: [below(-551), below(-151)], // but not in the views from far above, unless all that is seen there is snow
    },
    plume: { x: top.x, z: top.z, along: [0, 1], length: 0 }, // the great one off the summit: the stretch of crest it streams from, and which way that runs. No length: none

    quiet: 0, // how still it is. 0: the wind is always heard, and the music never stops. 1: hardly a sound when he stands, and long gaps in the music
    blue: 0, // the colour of bare ice, and of snow in the shade. 0: more grey than blue, as filmed on Everest. 1: deep blue, as under a clear sky with a low sun
    // How the film was graded: greener and warmer low on the mountain
    tint: { haze: [below(1549), below(549)], low: [below(2249), below(1049)], walls: [below(2349), below(1549)] },
    trees: [thaw.cold - 1000, thaw.cold - 200],

    woods: null, // trees, where they really stand, and the box they are in: trees.bin and trees.json among its ground files (game/trees.js). They need `built` too
    pistes: false, // marked pistes: ground/pistes.json, a net of them (pistes.js). The places then have `on` and `way`, and the descent has `more` of them
    climb: null, // the usual climbing route, if there is one: { line: its name in routes.json, places: the descent whose places lie along it }
    camps: [], // game/camps.js
    ropes: [], // fixed by climbers on steep ground: game/rope.js
    built: false, // lifts and buildings, as they really stand: built.json among its ground files (game/lifts.js, game/houses.js)
    // null: no strings of flags, and the finish is marked with bamboo wands
    flags: [0x2a62c9, 0xf2f2ee, 0xd02c2c, 0x2f9a4a, 0xf0c22a], // the colours of the strings of flags at the finish and in the camps. These are prayer flags
    people: { who: [], trail: null }, // game/people.js
    download: 6e6, // about how many bytes are fetched, for the loading bar
  };
};
