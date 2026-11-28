import { describe, expect, it } from "vitest";
import { corrections, type SignTemplate } from "./coach";

const tpl: SignTemplate = {
  landmarks: [],
  angleMedian: Array(15).fill(0.9),
  angleStd: Array(15).fill(0.05),
};

describe("finger-level coach", () => {
  it("says nothing when every joint is within tolerance", () => {
    expect(corrections(Array(15).fill(0.92), tpl)).toEqual([]);
  });

  it("asks to bend a finger that is straighter than the template", () => {
    const user = Array(15).fill(0.9);
    user[4] = 1.0; // index finger PIP: +2 SD
    user[5] = 1.05; // index finger DIP: +3 SD (worst)
    const out = corrections(user, tpl, 2);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ finger: "index", action: "bend" });
    expect(out[0].severity).toBeCloseTo(3);
  });

  it("asks to straighten a curled finger and ranks by severity", () => {
    const user = Array(15).fill(0.9);
    user[13] = 0.6; // pinky curled: -6 SD
    user[1] = 1.02; // thumb a bit straight: +2.4 SD
    const out = corrections(user, tpl, 2.2);
    expect(out.map((c) => [c.finger, c.action])).toEqual([
      ["pinky", "straighten"],
      ["thumb", "bend"],
    ]);
  });
});
