import { describe, expect, it } from "vitest";
import { LETTER_SIGNS, SIGNS } from "../data/signs";
import { textToSigns } from "./bangla";

const ids = (s: string) => textToSigns(s).map((t) => (t.space ? " " : (t.sign?.id ?? "?")));

describe("sign catalogue", () => {
  it("has 37 letter signs and 47 signs in total, with unique ids", () => {
    expect(LETTER_SIGNS).toHaveLength(37);
    expect(SIGNS).toHaveLength(47);
    expect(new Set(SIGNS.map((s) => s.id)).size).toBe(47);
    expect(LETTER_SIGNS[0].glyphs[0]).toBe("অ"); // paper: Sign 00 = অ
    expect(LETTER_SIGNS[36].glyphs[0]).toBe("ঁ"); // paper: Sign 36 = ঁ
  });
});

describe("textToSigns", () => {
  it("maps plain letters and keeps word breaks", () => {
    expect(ids("মা বাবা")).toEqual(["sign31", "sign01", " ", "sign30", "sign01", "sign30", "sign01"]);
  });

  it("shows a kar with its full vowel and flags it", () => {
    const [m, a] = textToSigns("মা");
    expect(m.notes).toEqual([]);
    expect(a.sign?.glyphs[0]).toBe("আ");
    expect(a.notes).toContain("vowel");
  });

  it("splits conjuncts and flags both parts", () => {
    const t = textToSigns("ক্ষ");
    expect(t.map((x) => x.sign?.glyphs[0])).toEqual(["ক", "শ"]);
    expect(t.every((x) => x.notes.includes("conjunct"))).toBe(true);
  });

  it("flags letters that share a handshape and letters BdSL47 does not cover", () => {
    const [n, r] = textToSigns("নর");
    expect(n.sign?.id).toBe("sign23");
    expect(n.notes).toContain("shared");
    expect(r.sign).toBeNull();
    expect(r.notes).toContain("unsupported");
  });

  it("treats decomposed and precomposed ড় identically (as one letter)", () => {
    const pre = textToSigns(String.fromCodePoint(0x09dc));
    const dec = textToSigns(String.fromCodePoint(0x09a1, 0x09bc));
    expect(pre).toHaveLength(1);
    expect(dec).toHaveLength(1);
    expect(dec[0].text).toBe(pre[0].text);
  });

  it("maps Bangla and ASCII digits to the digit signs", () => {
    expect(ids("১2")).toEqual(["sign38", "sign39"]);
  });

  it("ignores zero-width joiners and collapses repeated spaces", () => {
    expect(ids(`ক‍  খ`)).toEqual(["sign09", " ", "sign10"]);
  });
});
