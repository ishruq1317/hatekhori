// Exact TypeScript port of the v2 feature pipeline in ml/kaggle/train.py (centred → palm_frame →
// features_batch). Parity with Python is enforced by features.test.ts against golden.json.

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
const BONES: [number, number][] = CHAINS.flatMap((ch) =>
  ch.slice(1).map((b, i) => [ch[i], b] as [number, number]),
);

/** 63 local coords + 9 palm axes + 15 angles + 60 bone directions + 16 thumb distances + 5 curls + 10 tip distances. */
export const FEATURE_DIM = 63 + 9 + 15 + BONES.length * 3 + 16 + TIPS.length + TIP_PAIRS.length; // 178

/**
 * Mirror a hand only when MediaPipe is confident it is a left hand: its left/right guess wobbles on some
 * poses, and trusting every guess mirrored correct right hands (the v1 bug).
 */
export const LEFT_CONFIDENCE = 0.9;

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (v: Vec3) => Math.hypot(v[0], v[1], v[2]);
const scale = (v: Vec3, s: number): Vec3 => [v[0] * s, v[1] * s, v[2] * s];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** Raw MediaPipe landmarks (63 numbers, x/y normalised to the frame) → pixel-aspect, right-hand frame, wrist at origin. */
export function centred(lm: ArrayLike<number>, w: number, h: number, handed: Handed, score: number): Vec3[] {
  const flip = handed === "Left" && score >= LEFT_CONFIDENCE ? -1 : 1;
  const pts: Vec3[] = [];
  for (let i = 0; i < 21; i++) pts.push([flip * lm[i * 3] * w, lm[i * 3 + 1] * h, lm[i * 3 + 2] * w]); // z ≈ x scale
  const o = pts[0];
  return pts.map((p) => sub(p, o));
}

export interface PalmFrame {
  /** Hand shape in the palm's own axes, palm size = 1 (rotation-invariant). */
  local: Vec3[];
  /** Palm axes in camera coordinates: across the palm, wrist → middle knuckle, palm normal. */
  axes: [Vec3, Vec3, Vec3];
}

export function palmFrame(c: Vec3[]): PalmFrame {
  const s = Math.max((norm(c[5]) + norm(c[9]) + norm(c[17])) / 3, 1e-6);
  const q = c.map((v) => scale(v, 1 / s));
  const y = scale(q[9], 1 / Math.max(norm(q[9]), 1e-9));
  let x = sub(q[17], q[5]);
  x = sub(x, scale(y, dot(x, y)));
  x = scale(x, 1 / Math.max(norm(x), 1e-9));
  const z = cross(x, y);
  return { local: q.map((v) => [dot(x, v), dot(y, v), dot(z, v)]), axes: [x, y, z] };
}

/** 15 joint angles (3 per finger), each in [0, 1] where 1 = straight (π radians). */
export function jointAngles(c: Vec3[]): number[] {
  const out: number[] = [];
  for (const ch of CHAINS) {
    for (let j = 1; j < 4; j++) {
      const v1 = sub(c[ch[j - 1]], c[ch[j]]);
      const v2 = sub(c[ch[j + 1]], c[ch[j]]);
      const cos = dot(v1, v2) / Math.max(norm(v1) * norm(v2), 1e-9);
      out.push(Math.acos(Math.min(1, Math.max(-1, cos))) / Math.PI);
    }
  }
  return out;
}

export function featuresFromFrame({ local, axes }: PalmFrame): Float32Array {
  const f = new Float32Array(FEATURE_DIM);
  let k = 0;
  const push = (v: number) => {
    f[k++] = v;
  };
  for (const p of local) p.forEach(push);
  for (const a of axes) a.forEach(push);
  jointAngles(local).forEach(push);
  for (const [a, b] of BONES) {
    const d = sub(local[b], local[a]);
    scale(d, 1 / Math.max(norm(d), 1e-9)).forEach(push);
  }
  for (let j = 5; j < 21; j++) push(norm(sub(local[4], local[j])));
  const pc = scale(
    [0, 5, 9, 13, 17].reduce<Vec3>(
      (acc, i) => [acc[0] + local[i][0], acc[1] + local[i][1], acc[2] + local[i][2]],
      [0, 0, 0],
    ),
    1 / 5,
  );
  for (const t of TIPS) push(norm(sub(local[t], pc)));
  for (const [a, b] of TIP_PAIRS) push(norm(sub(local[a], local[b])));
  return f;
}

export const features = (lm: ArrayLike<number>, w: number, h: number, handed: Handed, score: number) =>
  featuresFromFrame(palmFrame(centred(lm, w, h, handed, score)));
