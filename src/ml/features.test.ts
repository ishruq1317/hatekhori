// Proves the browser computes exactly what the Python training pipeline computed:
// golden.json holds raw landmarks with the features and logits produced on Kaggle.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import golden from "./__fixtures__/golden.json";
import { FEATURE_DIM, features } from "./features";
import { Mlp, type MlpMeta } from "./mlp";

interface Golden {
  model: string;
  lm: number[];
  w: number;
  h: number;
  handed: "Left" | "Right";
  features: number[];
  logits: number[];
}

function loadModel(name: string) {
  const meta = JSON.parse(readFileSync(`public/models/${name}.json`, "utf8")) as MlpMeta;
  const buf = readFileSync(`public/models/${name}.bin`);
  return new Mlp(meta, new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4));
}

describe("TypeScript ↔ Python parity", () => {
  const cases = golden as Golden[];
  const models = new Map(["bdsl-letters", "bdsl-digits"].map((n) => [n, loadModel(n)]));

  it("has golden vectors for both models", () => {
    expect(cases.length).toBeGreaterThanOrEqual(20);
    expect(new Set(cases.map((c) => c.model))).toEqual(new Set(models.keys()));
  });

  it("feature vectors match to 1e-4", () => {
    for (const c of cases) {
      const f = features(c.lm, c.w, c.h, c.handed);
      expect(f.length).toBe(FEATURE_DIM);
      for (const [i, v] of c.features.entries()) expect(f[i]).toBeCloseTo(v, 4);
    }
  });

  it("model logits match and the predicted class is identical", () => {
    for (const c of cases) {
      const m = models.get(c.model);
      if (!m) throw new Error(`missing model ${c.model}`);
      const z = m.logits(features(c.lm, c.w, c.h, c.handed));
      for (const [i, v] of c.logits.entries()) expect(z[i]).toBeCloseTo(v, 2);
      const argmax = (a: ArrayLike<number>) => Array.from(a).indexOf(Math.max(...Array.from(a)));
      expect(argmax(z)).toBe(argmax(c.logits));
    }
  });
});
