// Turns noisy per-frame probabilities into deliberate, "held" recognitions.

export interface StableState {
  /** Index of the currently leading class (or -1 when no hand). */
  top: number;
  /** Smoothed probability of `top` (or of the target, in target mode). */
  conf: number;
  /** 0..1 progress of the current hold. */
  progress: number;
  /** True exactly once per completed hold. */
  confirmed: boolean;
}

export interface StabilizerOptions {
  alpha?: number; // EMA weight of the newest frame
  threshold?: number; // smoothed probability needed to count as "holding"
  holdMs?: number; // how long the hold must last
}

export class SignStabilizer {
  private ema: Float32Array | null = null;
  private holdStart = 0;
  private holding = -1;
  private released = true;
  private readonly alpha: number;
  readonly threshold: number;
  private readonly holdMs: number;

  constructor({ alpha = 0.35, threshold = 0.6, holdMs = 900 }: StabilizerOptions = {}) {
    this.alpha = alpha;
    this.threshold = threshold;
    this.holdMs = holdMs;
  }

  reset() {
    this.ema = null;
    this.holding = -1;
    this.released = true;
  }

  /**
   * @param probs per-class probabilities for this frame, or null when no hand is visible
   * @param target if given, only holds of this class count (coach mode)
   */
  update(probs: Float32Array | null, now: number, target?: number): StableState {
    if (!probs) {
      this.reset();
      return { top: -1, conf: 0, progress: 0, confirmed: false };
    }
    if (!this.ema || this.ema.length !== probs.length) this.ema = probs.slice();
    else
      for (let i = 0; i < probs.length; i++)
        this.ema[i] = this.alpha * probs[i] + (1 - this.alpha) * this.ema[i];

    let top = 0;
    for (let i = 1; i < this.ema.length; i++) if (this.ema[i] > this.ema[top]) top = i;
    const cls = target ?? top;
    const conf = this.ema[cls];
    const ok = conf >= this.threshold && (target === undefined || top === target);

    if (!ok) {
      this.holding = -1;
      this.released = true;
      return { top, conf, progress: 0, confirmed: false };
    }
    if (this.holding !== cls) {
      this.holding = cls;
      this.holdStart = now;
    }
    const progress = Math.min(1, (now - this.holdStart) / this.holdMs);
    const confirmed = progress >= 1 && this.released;
    if (confirmed) this.released = false; // must release (drop / change sign) before confirming again
    return { top, conf, progress: this.released ? progress : 1, confirmed };
  }
}
