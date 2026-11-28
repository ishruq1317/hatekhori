import { describe, expect, it } from "vitest";
import { SignStabilizer } from "./stability";

const p = (...v: number[]) => Float32Array.from(v);

describe("SignStabilizer", () => {
  it("confirms only after the sign is held for holdMs, exactly once", () => {
    const s = new SignStabilizer({ alpha: 1, threshold: 0.6, holdMs: 500 });
    expect(s.update(p(0.9, 0.1), 0).confirmed).toBe(false);
    expect(s.update(p(0.9, 0.1), 300).progress).toBeCloseTo(0.6);
    expect(s.update(p(0.9, 0.1), 500).confirmed).toBe(true);
    expect(s.update(p(0.9, 0.1), 800).confirmed).toBe(false); // must release first
  });

  it("re-arms after the hand drops, allowing a repeated letter", () => {
    const s = new SignStabilizer({ alpha: 1, threshold: 0.6, holdMs: 100 });
    s.update(p(0.9, 0.1), 0);
    expect(s.update(p(0.9, 0.1), 100).confirmed).toBe(true);
    s.update(null, 150);
    s.update(p(0.9, 0.1), 200);
    expect(s.update(p(0.9, 0.1), 300).confirmed).toBe(true);
  });

  it("in target mode ignores other confident classes", () => {
    const s = new SignStabilizer({ alpha: 1, threshold: 0.6, holdMs: 100 });
    s.update(p(0.95, 0.05), 0, 1);
    const r = s.update(p(0.95, 0.05), 200, 1);
    expect(r.confirmed).toBe(false);
    expect(r.top).toBe(0);
  });

  it("smooths single-frame spikes", () => {
    const s = new SignStabilizer({ alpha: 0.3, threshold: 0.6, holdMs: 100 });
    s.update(p(0.1, 0.9), 0);
    expect(s.update(p(0.9, 0.1), 10).top).toBe(1); // one noisy frame does not flip the answer
  });
});
