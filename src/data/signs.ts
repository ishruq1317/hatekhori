// BdSL47 sign catalogue. Paper (Rayeed et al., Data in Brief 2023): Sign 00–36 = letter signs
// from অ to ঁ in alphabet order; Sign 37–46 = digits ০–৯. Several letters share one handshape,
// so a letter sign lists every glyph it stands for (first = the one we display).
// The letter grouping is documented and verified in ml/LABELS.md.

export type SignKind = "letter" | "digit";
export type ModelName = "bdsl-letters" | "bdsl-digits";

export interface Sign {
  id: string; // "sign00"
  index: number; // BdSL47 sign number
  kind: SignKind;
  glyphs: string[];
  roman: string;
  model: ModelName;
  classIndex: number; // output index inside its model
}

// [glyphs, romanisation] for Sign 00..36, in BdSL47 order. How each one was verified: ml/LABELS.md.
// Letters with no sign of their own in BdSL47 (য র ড় ঢ় য় ৎ ঃ) are deliberately absent.
const LETTER_GROUPS: [string[], string][] = [
  [["অ"], "ô"],
  [["আ"], "a"],
  [["ই", "ঈ"], "i / ī"],
  [["উ", "ঊ"], "u / ū"],
  [["ঋ"], "ri"],
  [["এ"], "e"],
  [["ঐ"], "oi"],
  [["ও"], "o"],
  [["ঔ"], "ou"],
  [["ক"], "kô"],
  [["খ"], "khô"],
  [["গ"], "gô"],
  [["ঘ"], "ghô"],
  [["ঙ"], "ngô"],
  [["চ"], "chô"],
  [["ছ"], "chhô"],
  [["জ"], "jô"],
  [["ঝ"], "jhô"],
  [["ঞ"], "nyô"],
  [["ট"], "ṭô"],
  [["ঠ"], "ṭhô"],
  [["ড"], "ḍô"],
  [["ঢ"], "ḍhô"],
  [["ণ", "ন"], "nô"],
  [["ত"], "tô"],
  [["থ"], "thô"],
  [["দ"], "dô"],
  [["ধ"], "dhô"],
  [["প"], "pô"],
  [["ফ"], "phô"],
  [["ব", "ভ"], "bô / bhô"],
  [["ম"], "mô"],
  [["ল"], "lô"],
  [["শ", "ষ", "স"], "shô / sô"],
  [["হ"], "hô"],
  [["ং"], "anusvar"],
  [["ঁ"], "chandrabindu"],
];

const DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

export const SIGNS: Sign[] = [
  ...LETTER_GROUPS.map(([glyphs, roman], i) => ({
    id: `sign${String(i).padStart(2, "0")}`,
    index: i,
    kind: "letter" as const,
    glyphs,
    roman,
    model: "bdsl-letters" as const,
    classIndex: i,
  })),
  ...DIGITS.map((d, i) => ({
    id: `sign${37 + i}`,
    index: 37 + i,
    kind: "digit" as const,
    glyphs: [d],
    roman: String(i),
    model: "bdsl-digits" as const,
    classIndex: i,
  })),
];

export const LETTER_SIGNS = SIGNS.filter((s) => s.kind === "letter");
export const DIGIT_SIGNS = SIGNS.filter((s) => s.kind === "digit");
const BY_ID = new Map(SIGNS.map((s) => [s.id, s]));
export const signById = (id: string | undefined) => (id ? BY_ID.get(id) : undefined);

export const GLYPH_TO_SIGN = new Map<string, Sign>();
for (const s of SIGNS) for (const g of s.glyphs) GLYPH_TO_SIGN.set(g, s);

export interface Lesson {
  id: string;
  kind: SignKind;
  n: number;
  signs: Sign[];
}

function chunk(signs: Sign[], sizes: number[], kind: SignKind): Lesson[] {
  const out: Lesson[] = [];
  let o = 0;
  sizes.forEach((size, i) => {
    if (o >= signs.length) return;
    out.push({ id: `${kind}-${i + 1}`, kind, n: i + 1, signs: signs.slice(o, o + size) });
    o += size;
  });
  return out;
}

export const LESSONS: Lesson[] = [
  ...chunk(LETTER_SIGNS, [5, 5, 5, 5, 5, 4, 4, 4], "letter"),
  ...chunk(DIGIT_SIGNS, [5, 5], "digit"),
];

export const modelSigns = (model: ModelName) => SIGNS.filter((s) => s.model === model);
