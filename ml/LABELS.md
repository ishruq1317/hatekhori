# Sign number → Bangla letter: how the mapping was verified

BdSL47 stores signs as folders `sign00` … `sign46`. The paper (Rayeed et al., *Data in Brief* 51, 2023) states:

- **Sign 00–36 are letter signs "from অ to ঁ"**, in alphabet order; **Sign 37–46 are the digits ০–৯**.
- Its full letter table is published only as a 100 × 144-pixel image, which is too small to read. So we
  verified the mapping ourselves.

## Method

1. `train.py` renders a contact sheet per class: 4 hand crops from 4 different signers.
2. It renders the same for **KU-BdSL** (an independent one-handed BdSL dataset, CC BY 4.0) whose class
   folders are named by **Unicode code point** (e.g. `2453` = U+0995 = ক), so their letters are known.
   24 KU classes were usable: ক খ গ ঘ ঙ চ ছ ঝ ঞ ট ঠ ড ঢ থ দ ধ প ফ ম ল হ ং ঃ ঁ.
3. Each BdSL47 sign was compared by handshape with the KU sheets (**anchors**). Every anchor landed exactly
   where alphabet order predicts, which confirms the paper's ordering.
4. Signs between anchors were assigned by **alphabet order and count**. For example, there are 9 signs
   before ক (S09), but 11 vowels. The only order-preserving fit has ই/ঈ and উ/ঊ sharing one sign each.
   Likewise ণ/ন, ব/ভ and শ/ষ/স share one sign.
5. Cross-check: the model's most-confused pairs (ঞ↔চ, শ↔ত, উ↔ঢ, ং↔ঠ) are visually similar handshapes,
   as expected.

## Result

| Sign | Letter(s) | Evidence | | Sign | Letter(s) | Evidence |
|---|---|---|---|---|---|---|
| S00 | অ | paper | | S19 | ট | KU anchor (fist) |
| S01 | আ | order | | S20 | ঠ | order (KU ঠ similar) |
| S02 | ই ঈ | order + count | | S21 | ড | order (KU ড similar) |
| S03 | উ ঊ | order + count | | S22 | ঢ | KU anchor |
| S04 | ঋ | order | | S23 | ণ ন | order + count |
| S05 | এ | order | | S24 | ত | order |
| S06 | ঐ | order | | S25 | থ | KU anchor |
| S07 | ও | order | | S26 | দ | KU anchor (thumbs-up) |
| S08 | ঔ | order | | S27 | ধ | KU anchor |
| S09 | ক | KU anchor (sideways C) | | S28 | প | KU anchor (two fingers down) |
| S10 | খ | KU anchor | | S29 | ফ | KU anchor (fingers down) |
| S11 | গ | KU anchor | | S30 | ব ভ | order + count |
| S12 | ঘ | KU anchor | | S31 | ম | KU anchor |
| S13 | ঙ | KU anchor | | S32 | ল | KU anchor (L-hand) |
| S14 | চ | KU anchor | | S33 | শ ষ স | order + count |
| S15 | ছ | order (KU ছ similar) | | S34 | হ | KU anchor |
| S16 | জ | order | | S35 | ং | KU anchor |
| S17 | ঝ | KU anchor | | S36 | ঁ | paper + KU anchor |
| S18 | ঞ | KU anchor | | | | |

**Not covered by BdSL47:** য, র, ড়, ঢ়, য়, ৎ, ঃ have no sign of their own. We do not guess which sign they
share; Text → Sign marks them *"Not in the BdSL47 alphabet"*.

## Confidence and how to correct it

The 20 KU anchors are strong. Order-only assignments (vowels S01–S08, S15, S16, S20, S21, S23, S24, S30,
S33) are well constrained but not independently confirmed. If a BdSL teacher finds an error, fix it in
`src/data/signs.ts` (one line per sign). No retraining is needed, because the models predict sign numbers,
not letters.
