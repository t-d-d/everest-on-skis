// Where the sun is, anywhere on Earth, on any date. where: { lat, lon, zone }, zone being hours ahead of Greenwich; date: [year, month, day]; hours: local clock time.
// Gives a direction as [x east, y up, z south], as the game uses. Good to a fraction of a degree
export function sunAt({ lat, lon, zone }, date, hours) {
  const R = Math.PI / 180,
    day = yearDay(date),
    a = ((day + 10) * 360) / 365.25,
    dec = -Math.asin(0.39779 * Math.cos((a + 1.914 * Math.sin((((day - 2) * 360) / 365.25) * R)) * R)),
    b = (((day - 81) * 360) / 365.25) * R;
  const late = (9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b)) / 60,
    ha = (hours - zone + lon / 15 + late - 12) * 15 * R,
    p = lat * R; // late: how far a sundial runs ahead of a clock
  return [
    -Math.cos(dec) * Math.sin(ha),
    Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(ha),
    Math.sin(p) * Math.cos(dec) * Math.cos(ha) - Math.cos(p) * Math.sin(dec),
  ];
}
export const yearDay = ([y, m, d]) => (Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 864e5;
// How high the sun can melt the surface on a fine afternoon: highest a month after midsummer, lowest a month after midwinter. thaw: { warm, cold } heights in metres
export const thawLine = ({ lat, thaw }, date) =>
  (thaw.warm + thaw.cold) / 2 + ((thaw.warm - thaw.cold) / 2) * Math.cos(((yearDay(date) - (lat < 0 ? 25 : 206)) * 2 * Math.PI) / 365.25);
