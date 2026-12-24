// Everest: what is true of this mountain and no other, for the snow rules in snow.js. For another mountain, write a file like this one (NEW-MOUNTAIN.md says how to find each number) and point core.js at it.
// Heights are in metres. x is metres east and z metres south of the middle of the map. Lists of [height, amount] are joined with straight lines.
export const SNOW = {
  wind: [.8, .6], // the way it blows, as x and z: here from the west-north-west
  from: 4800, // no snow map below this height
  soft: { // deep soft snow. 0 is none, 1 is as deep as it gets
    heights: [[4900, -.6], [5380, -.6], [5480, .12], [5900, .22], [6350, .42], [6800, .42], [7300, .40], [7820, .28], [7950, .02], [8080, .24], [8250, .50], [8420, .66], [8600, .84], [8760, .80], [8850, .72]], // as filmed: most on the summit ridge and around the Balcony, blown off at the South Col, trodden firm at Base Camp
    stripped: [[8480, .06], [8150, .25], [0, .5]], // above each height, the most that the wind takes off a bulge. On film the high crest keeps its snow
    fine: { deep: .66, thin: [8500, 8560, .2] }, // the summit ridge, which has its own measured shape: deep all along, a little less below the South Summit
  },
  ice: { // bare ice. 0 is none, 1 is nearly all ice
    heights: [[5300, -.6], [5450, .34], [5900, .40], [6050, .28], [6450, .26], [6750, .30], [7300, .30], [7750, .26], [7930, .42], [8060, .30], [8250, .10], [8420, -.4], [8850, -.6]], // most on the wind-blown South Col and the Lhotse Face, none on the summit ridge or around the Balcony
    seen: .75, // how far to trust the satellite (assets/near_i.webp)
    glaze: [6300, 6900], // below the first height it is thin ice, from snow that melted by day and froze at night; above the second it is old blue glacier ice, blown bare
    melts: { faces: [-.5, .86], by: .30 }, // where it glazes most: slopes that the afternoon sun softened, and that the morning sun has not reached. This stands in for the hours of sun: every descent here starts at a set time
    line: { near: 25, keep: .62 }, // within so many metres of the way down there is less, so that there is always a way round
  },
};
