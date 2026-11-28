// Exact TypeScript port of ml/kaggle/train.py → canonical(), angles(), features_from_canonical().
// Parity with the Python training pipeline is enforced by features.test.ts against golden.json.

export type Vec3 = [number, number, number];
export type Handed = "Left" | "Right";

/** Landmark chains per finger (wrist → tip), MediaPipe indexing. */
export const CHAINS = [
  [0, 1, 2, 3, 4],
  [0, 5, 6, 7, 8],
  [0, 9, 10, 11, 12],
  [0, 13, 14, 15, 16],
  [0, 17, 18, 19, 20],
] as const;
const TIPS = [4, 8, 12, 16, 20] as const;
const TIP_PAIRS: [number, number][] = TIPS.flatMap((a, i) =>
  TIPS.slice(i + 1).map((b) => [a, b] as [number, number]),
);

export const FEATURE_DIM = 63 + 15 + TIP_PAIRS.length; // 88

/**
 * Raw MediaPipe landmarks (63 numbers, x/y normalised to the frame) → canonical hand:
 * pixel-aspect corrected, mirrored into a right-hand frame, wrist at origin, scaled by palm length.
 */
export function canonical(lm: ArrayLike<number>, w: number, h: number, handed: Handed): Vec3[] {
  const pts: Vec3[] = [];
  for (let i = 0; i < 21; i++) {
    let x = lm[i * 3] * w;
    const y = lm[i * 3 + 1] * h;
    const z = lm[i * 3 + 2] * w; // MediaPipe: z uses roughly the same scale as x
    if (handed === "Left") x = -x;
    pts.push([x, y, z]);
  }
  const [wx, wy, wz] = pts[0];
  for (const p of pts) {
    p[0] -= wx;
    p[1] -= wy;
    p[2] -= wz;
  }
  const scale = Math.max(Math.hypot(pts[9][0], pts[9][1]), 1e-6);
  return pts.map(([x, y, z]) => [x / scale, y / scale, z / scale]);
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const norm = (v: Vec3) => Math.hypot(v[0], v[1], v[2]);

/** 15 joint angles (3 per finger), each in [0, 1] where 1 = straight (π radians). */
export function jointAngles(c: Vec3[]): number[] {
  const out: number[] = [];
  for (const ch of CHAINS) {
    for (let j = 1; j < 4; j++) {
      const v1 = sub(c[ch[j - 1]], c[ch[j]]);
      const v2 = sub(c[ch[j + 1]], c[ch[j]]);
      const cos = (v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2]) / Math.max(norm(v1) * norm(v2), 1e-9);
      out.push(Math.acos(Math.min(1, Math.max(-1, cos))) / Math.PI);
    }
  }
  return out;
}

export function featuresFromCanonical(c: Vec3[]): Float32Array {
  const f = new Float32Array(FEATURE_DIM);
  let k = 0;
  for (const p of c) for (const v of p) f[k++] = v;
  for (const a of jointAngles(c)) f[k++] = a;
  for (const [a, b] of TIP_PAIRS) f[k++] = norm(sub(c[a], c[b]));
  return f;
}

export const features = (lm: ArrayLike<number>, w: number, h: number, handed: Handed) =>
  featuresFromCanonical(canonical(lm, w, h, handed));
