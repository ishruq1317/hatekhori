---
license: cc-by-4.0
language:
  - bn
tags:
  - sign-language
  - bangla-sign-language
  - bdsl
  - hand-landmarks
  - mediapipe
  - onnx
  - accessibility
datasets:
  - BdSL47
metrics:
  - accuracy
  - f1
pipeline_tag: tabular-classification
---

# Hatekhori BdSL47 recognisers

Two small classifiers that recognise **static, one-handed Bangla Sign Language (BdSL) fingerspelling signs**
from MediaPipe hand landmarks. They power [Hatekhori](https://hatekhori-q4g6.vercel.app), a free web app that
teaches the BdSL alphabet with live, on-device coaching. Source: <https://github.com/ishruq1317/hatekhori>.

| Model | Classes | Input | Size |
|---|---|---|---|
| `bdsl-letters` | 37 letter signs (BdSL47 Sign 00–36, অ … ঁ) | 88 hand features | ~240 KB (float32), ~67 KB (int8 ONNX) |
| `bdsl-digits` | 10 digit signs (BdSL47 Sign 37–46, ০ … ৯) | 88 hand features | ~230 KB (float32), ~64 KB (int8 ONNX) |

## Evaluation — leave-one-signer-out (every test person unseen)

| Model | Accuracy | Macro-F1 | Top-3 | ECE | Logistic-regression baseline |
|---|---|---|---|---|---|
| Letters (37) | **82.9 %** (folds 76.1–88.9 %) | 82.8 % | **97.1 %** | 0.038 | 77.5 % |
| Digits (10) | **99.6 %** | 99.6 % | 100 % | 0.045 | 99.5 % |

Signers who share an identical age/gender folder label are held out together (7 groups per subset), which is
stricter than per-person folds. The dataset paper reports 97.8 % F1 on a *random* split, where the same people
appear in training and test data. These numbers are what a new person should expect. Full per-signer,
per-class and confusion results: `metrics.json`.

## Inputs

1. Run **MediaPipe Hand Landmarker 1.2.3** (`hand_landmarker.task`, float16 v1) on an **unmirrored** frame.
2. Canonicalise the 21 landmarks: multiply x by frame width, y by frame height, z by width; if handedness is
   `Left`, negate x; subtract the wrist (landmark 0); divide by the 2-D distance wrist → landmark 9.
3. Features (88): the 63 canonical coordinates, 15 joint angles (3 per finger, angle/π), and the 10 pairwise
   fingertip distances. The reference implementations are `ml/kaggle/train.py` (Python) and
   `src/ml/features.ts` (TypeScript), and a golden-vector test proves they match.

ONNX models take `features` `[batch, 88]` and output `probs` `[batch, C]` (standardisation is built in).
The `.bin` files hold raw float32 weights in the layout described in each `.json`.

## Training

- **Data:** [BdSL47](https://doi.org/10.17632/pbb3w3f92y.3) (Rayeed et al., *Data in Brief* 51, 2023;
  CC BY 4.0): 47,212 images, 10 signers per subset. Landmarks were re-extracted with MediaPipe 1.2.3, with
  hands found in 99.7 % of images.
- **Model:** MLP 88 → 256 → 128 → C, ReLU, dropout 0.3, AdamW (lr 1e-3, wd 1e-4), cosine schedule,
  label smoothing 0.05, 40 epochs, batch 256. Augmentation: in-plane rotation ±20°, depth scaling 0.7–1.3,
  Gaussian noise σ = 0.02.
- **Compute:** Kaggle free tier, about 36 min end to end (mostly landmark extraction and cross-validation).

## Intended use and limitations

- **Intended:** learning and practising BdSL fingerspelling, with feedback, in an educational app.
- **Not intended:** translating sign language, or any high-stakes communication (medical, legal, emergency).
- Covers 47 static one-handed signs only: no word signs, movement or two-handed signs. Some Bangla letters
  share one handshape. য র ড় ঢ় য় ৎ ঃ have no BdSL47 sign.
- Trained on 10 teenage and adult signers per subset (ages 14–62). Accuracy may drop for young children,
  unusual lighting or partially visible hands.
- The sign-number → letter mapping was verified against KU-BdSL; see `LABELS.md` in the source repository.

## Licence and attribution

Weights are released under **CC BY 4.0**, matching the training data. Please cite the BdSL47 dataset:

> S. M. Rayeed, S. T. Tuba, H. Mahmud, M. H. U. Mazumder, S. H. Mukta, K. Hasan. *BdSL47: A complete
> depth-based Bangla sign alphabet and digit dataset.* Data in Brief 51 (2023) 109799.
