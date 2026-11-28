// Finger-level corrective feedback: compares the learner's joint angles with the target sign's
// template (median + spread across 10 dataset signers) and names the finger that is most off.

import type { Vec3 } from "./features";

export interface SignTemplate {
  landmarks: Vec3[];
  angleMedian: number[];
  angleStd: number[];
}

export const FINGERS = ["thumb", "index", "middle", "ring", "pinky"] as const;
export type Finger = (typeof FINGERS)[number];

export interface Correction {
  finger: Finger;
  /** "bend" = curl this finger more; "straighten" = open it more. */
  action: "bend" | "straighten";
  /** How many template standard deviations away the worst joint is. */
  severity: number;
}

/**
 * @param userAngles 15 joint angles from jointAngles() (1 = straight)
 * @param threshold z-score above which a joint counts as wrong
 * @returns at most one correction per finger, most severe first
 */
export function corrections(userAngles: number[], t: SignTemplate, threshold = 2.2): Correction[] {
  const out: Correction[] = [];
  FINGERS.forEach((finger, fi) => {
    let worst = 0;
    let signed = 0;
    for (let j = 0; j < 3; j++) {
      const k = fi * 3 + j;
      const z = (userAngles[k] - t.angleMedian[k]) / t.angleStd[k];
      if (Math.abs(z) > Math.abs(worst)) {
        worst = z;
        signed = Math.sign(z);
      }
    }
    if (Math.abs(worst) >= threshold) {
      // Larger angle than the template = finger straighter than it should be → bend it.
      out.push({ finger, action: signed > 0 ? "bend" : "straighten", severity: Math.abs(worst) });
    }
  });
  return out.sort((a, b) => b.severity - a.severity);
}
