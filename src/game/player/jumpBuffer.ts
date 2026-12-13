// GDD §9.4 — attack/dodge/jump inputs buffer 15 logic frames.
// Pressing jump just before landing must still jump on the first grounded tick.
export class JumpBuffer {
  private remaining = 0;

  constructor(private readonly frames: number) {}

  press(): void {
    this.remaining = this.frames;
  }

  /** Called once per logic tick, after the controller consumes it. */
  tick(): void {
    if (this.remaining > 0) this.remaining -= 1;
  }

  consumeIfReady(grounded: boolean): boolean {
    if (!grounded || this.remaining <= 0) return false;
    this.remaining = 0;
    return true;
  }

  get active(): boolean {
    return this.remaining > 0;
  }

  get framesRemaining(): number {
    return this.remaining;
  }
}
