// Playtime accounting for the save document. Advanced by the fixed logic tick
// (never by wall clock), so pausing does not inflate the number.
let seconds = 0;

export const playClock = {
  reset(value = 0): void {
    seconds = Math.max(0, value);
  },
  tick(dt: number): void {
    seconds += dt;
  },
  seconds(): number {
    return Math.floor(seconds);
  },
};
