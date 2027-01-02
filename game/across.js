// His body, going from one side of his skis to the other. Both his skis lean the same way, so they count as one, with one edge: a monoski. He stands on that edge, and it is on edge as far as his body is out to the side.
// The thumb says where he wants to be, and he brings himself there. So the quicker the thumb goes over, the faster he goes across, and the harder he has to be caught on the other side. What catches him is the snow under his edge, in skier.js, and nothing in here knows about it. Plain sums
export class Across {
  constructor() {
    this.rest();
  }
  rest(at = 0) {
    this.at = at; // how far out he is, -1 (left) to 1, 1 being as far as he leans in the hardest turn
    this.v = 0; // and how fast he goes, 1/s
    this.stops = 0; // how hard he has to be stopped, going out to the side he is on, 1/s2
  }
  // to: where he wants to be. quick: how fast he brings himself there, 1/s. He slows down for it by himself, and does not go past it. Exact, however long the step
  step(dt, to, quick) {
    const far = this.at - to,
      b = this.v + quick * far,
      e = Math.exp(-quick * dt),
      was = this.v;
    this.at = to + (far + b * dt) * e;
    this.v = (b - quick * (far + b * dt)) * e;
    const out = Math.sign(this.at);
    this.stops = this.v * out > 0 && dt ? Math.max(0, (was - this.v) * out) / dt : 0;
  }
}
