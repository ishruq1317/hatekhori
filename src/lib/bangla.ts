// Bangla text → sequence of BdSL fingerspelling signs, flagging everything that is approximated.
import { GLYPH_TO_SIGN, type Sign } from "../data/signs";

export type TokenNote = "vowel" | "conjunct" | "unsupported" | "shared";

export interface Token {
  text: string;
  sign: Sign | null;
  notes: TokenNote[];
  space?: boolean;
}

/** Dependent vowel signs (কার) → their independent vowel. */
const KAR: Record<string, string> = {
  "া": "আ",
  "ি": "ই",
  "ী": "ঈ",
  "ু": "উ",
  "ূ": "ঊ",
  "ৃ": "ঋ",
  "ে": "এ",
  "ৈ": "ঐ",
  "ো": "ও",
  "ৌ": "ঔ",
};
const HASANTA = "্";
const ASCII_DIGITS = "0123456789";
const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
// Code points spelled out on purpose: editors and formatters silently re-normalise these letters.
const NUKTA_LETTERS: [string, string][] = [
  [String.fromCodePoint(0x09a1, 0x09bc), String.fromCodePoint(0x09dc)], // ড়
  [String.fromCodePoint(0x09a2, 0x09bc), String.fromCodePoint(0x09dd)], // ঢ়
  [String.fromCodePoint(0x09af, 0x09bc), String.fromCodePoint(0x09df)], // য়
];
const ZWNJ = String.fromCodePoint(0x200c);
const ZWJ = String.fromCodePoint(0x200d);

export function textToSigns(input: string): Token[] {
  // NFC decomposes ড় ঢ় য় (composition exclusions) into base + nukta; recombine them so each is one letter.
  let text = input.normalize("NFC");
  for (const [decomposed, single] of NUKTA_LETTERS) text = text.replaceAll(decomposed, single);
  text = text.replaceAll(ZWNJ, "").replaceAll(ZWJ, "");

  const out: Token[] = [];
  let pendingConjunct = false;
  for (const ch of text) {
    if (/\s/.test(ch)) {
      if (out.length && !out[out.length - 1].space)
        out.push({ text: " ", sign: null, notes: [], space: true });
      pendingConjunct = false;
      continue;
    }
    if (ch === HASANTA) {
      pendingConjunct = true; // the previous and next letters are signed separately
      if (out.length && !out[out.length - 1].notes.includes("conjunct"))
        out[out.length - 1].notes.push("conjunct");
      continue;
    }
    const notes: TokenNote[] = [];
    let glyph = ch;
    if (KAR[ch]) {
      glyph = KAR[ch];
      notes.push("vowel");
    }
    const ascii = ASCII_DIGITS.indexOf(ch);
    if (ascii >= 0) glyph = BN_DIGITS[ascii];
    if (pendingConjunct) {
      notes.push("conjunct");
      pendingConjunct = false;
    }
    const sign = GLYPH_TO_SIGN.get(glyph) ?? null;
    if (!sign) notes.push("unsupported");
    else if (sign.glyphs.length > 1) notes.push("shared");
    out.push({ text: ch, sign, notes });
  }
  if (out.length && out[out.length - 1].space) out.pop();
  return out;
}
