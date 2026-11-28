import { describe, expect, it } from "vitest";
import { Mlp, softmax } from "./mlp";

describe("Mlp", () => {
  // 2 inputs → 2 hidden (ReLU) → 2 outputs, identity normalisation
  const meta = {
    name: "t",
    inputDim: 2,
    layers: [
      [2, 2],
      [2, 2],
    ] as [number, number][],
    labels: ["a", "b"],
  };
  const blob = Float32Array.from([
    0,
    0, // mean
    1,
    1, // std
    1,
    0,
    0,
    1, // W1 (identity)
    0,
    -5, // b1  (second hidden unit clipped by ReLU for small inputs)
    1,
    1,
    -1,
    1, // W2
    0,
    0, // b2
  ]);

  it("runs Linear → ReLU → Linear with standardisation", () => {
    const m = new Mlp(meta, blob);
    expect(Array.from(m.logits(Float32Array.from([2, 3])))).toEqual([2, -2]); // h=[2,0] → [2,-2]
    expect(Array.from(m.logits(Float32Array.from([1, 8])))).toEqual([4, 2]); // h=[1,3] → [4,2]
  });

  it("rejects a weight blob of the wrong size", () => {
    expect(() => new Mlp(meta, blob.subarray(1))).toThrow(/mismatch/);
  });

  it("softmax is stable and normalised", () => {
    const s = softmax(Float32Array.from([1000, 1000, 0]));
    expect(s[0]).toBeCloseTo(0.5);
    expect(s[0] + s[1] + s[2]).toBeCloseTo(1);
  });
});
