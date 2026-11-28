// Tiny dependency-free MLP inference (Linear → ReLU → … → Linear). Weights come from ml/kaggle/train.py.
// ~60k parameters, so plain loops beat shipping a 10 MB ONNX runtime to every visitor.

export interface MlpMeta {
  name: string;
  inputDim: number;
  layers: [number, number][]; // [out, in]
  labels: string[];
}

export class Mlp {
  readonly meta: MlpMeta;
  private readonly mean: Float32Array;
  private readonly std: Float32Array;
  private readonly weights: { w: Float32Array; b: Float32Array; out: number; inp: number }[] = [];

  constructor(meta: MlpMeta, blob: Float32Array) {
    this.meta = meta;
    const d = meta.inputDim;
    this.mean = blob.subarray(0, d);
    this.std = blob.subarray(d, 2 * d);
    let o = 2 * d;
    for (const [out, inp] of meta.layers) {
      const w = blob.subarray(o, o + out * inp);
      o += out * inp;
      const b = blob.subarray(o, o + out);
      o += out;
      this.weights.push({ w, b, out, inp });
    }
    if (o !== blob.length)
      throw new Error(`${meta.name}: weight blob size mismatch (${o} vs ${blob.length})`);
  }

  logits(x: Float32Array): Float32Array {
    let a = new Float32Array(x.length);
    for (let i = 0; i < x.length; i++) a[i] = (x[i] - this.mean[i]) / this.std[i];
    this.weights.forEach(({ w, b, out, inp }, li) => {
      const next = new Float32Array(out);
      for (let r = 0; r < out; r++) {
        let s = b[r];
        const row = r * inp;
        for (let c = 0; c < inp; c++) s += w[row + c] * a[c];
        next[r] = li < this.weights.length - 1 ? Math.max(0, s) : s;
      }
      a = next;
    });
    return a;
  }

  probs(x: Float32Array): Float32Array {
    return softmax(this.logits(x));
  }
}

export function softmax(z: Float32Array): Float32Array {
  let m = -Infinity;
  for (const v of z) m = Math.max(m, v);
  const e = z.map((v) => Math.exp(v - m));
  let s = 0;
  for (const v of e) s += v;
  return e.map((v) => v / s);
}

const cache = new Map<string, Promise<Mlp>>();

import { MODEL_VERSION } from "../config";
import { FEATURE_DIM } from "./features";

/** Loads `/models/<name>.json` + `/models/<name>.bin` once per session. */
export function loadMlp(name: string): Promise<Mlp> {
  let p = cache.get(name);
  if (!p) {
    p = (async () => {
      const [metaRes, binRes] = await Promise.all([
        fetch(`/models/${name}.json?v=${MODEL_VERSION}`),
        fetch(`/models/${name}.bin?v=${MODEL_VERSION}`),
      ]);
      if (!metaRes.ok || !binRes.ok) throw new Error(`Could not load model ${name}`);
      const meta: MlpMeta = await metaRes.json();
      // A stale cached model with a different feature layout would give silently wrong answers.
      if (meta.inputDim !== FEATURE_DIM)
        throw new Error(`${name}: expects ${meta.inputDim} features, app computes ${FEATURE_DIM}`);
      return new Mlp(meta, new Float32Array(await binRes.arrayBuffer()));
    })();
    p.catch(() => cache.delete(name)); // allow retry after a network error
    cache.set(name, p);
  }
  return p;
}
