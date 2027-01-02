// The clock of a run. It counts how many steps have come due since the last picture, and knows nothing of what is in them: that is run.js. Plain sums, with no game attached
export const TICK = 1 / 120; // seconds in a step: as many as the fastest common screens show pictures, so that each of those has something new in it. With 180 or 240 a second he skis the same
export const SLOW = 0.28; // slow motion: the steps are the same, and come less often

export class Steps {
  constructor() {
    this.reset();
  }
  reset() {
    this.owed = 0; // seconds that have gone by for the player and not yet for the run
    this.part = 0; // how far on the way to the next step that is, from 0 to 1
    this.n = 0; // steps taken for the last picture
  }
  // Lets dt seconds go by for the player: as many steps as fit, and what is left over waits for the next picture.
  // step(t): takes one, which lasts t seconds for the player. slow(): is it slow motion? going(): does the run still go on?
  // Says how much of the run is seen to go by, in seconds, which is less in slow motion
  advance(dt, step, slow = () => false, going = () => true) {
    const was = this.part,
      lasts = () => TICK / (slow() ? SLOW : 1);
    this.n = 0;
    this.owed += dt;
    for (let t; this.owed >= (t = lasts()) - 1e-9 && going(); this.n++) {
      this.owed = Math.max(0, this.owed - t);
      step(t);
    }
    this.part = Math.min(1, this.owed / lasts());
    return Math.max(0, this.n + this.part - was) * TICK;
  }
}
