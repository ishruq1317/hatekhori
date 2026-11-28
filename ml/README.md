# ML pipeline

Everything that produces `public/models/*` lives in [`kaggle/train.py`](kaggle/train.py) and runs as a
Kaggle script kernel.

## What it does

1. **Discover** every BdSL47 image and read its signer (from the `User NN - Gender, Age` folder) and its
   sign number (`signNN`). Sign 00–36 are letter signs (অ … ঁ), 37–46 are digits ০–৯ (Rayeed et al., 2023).
2. **Re-extract landmarks** with MediaPipe Hand Landmarker **1.2.3**, using the *same* `hand_landmarker.task`
   file the browser loads. The dataset ships landmarks from MediaPipe 0.10.5; re-extracting avoids a silent
   train/serve mismatch.
3. **Centre** each hand: multiply x/y by the image width/height (aspect-correct), move the wrist to the
   origin, and mirror it into a right-hand frame **only when MediaPipe is ≥ 90 % sure it is a left hand**.
   v1 trusted every guess and mirrored 404 correct right hands (150 of them on গ), see "Ablation" below.
4. **Palm frame + features (178):** express the hand in axes built from its own palm (wrist → middle knuckle,
   across the knuckles, palm normal), scaled by palm size. This makes the shape tilt- and distance-proof.
   Features: 63 palm-frame coordinates, the 9 palm-axis components (orientation is kept explicitly, because
   e.g. ড and ঝ differ only by orientation), 15 joint angles, 20 bone directions, 16 thumb-tip-to-joint
   distances (contact cues), 5 fingertip-to-palm distances (curl), 10 fingertip distances.
   `src/ml/features.ts` is a line-by-line port; `golden.json` proves both produce the same numbers.
5. **Evaluate leave-one-signer-out.** For each signer: train on everyone else (with ±20° 3-D rotation and
   landmark-noise augmentation), test on the held-out person. Reported: accuracy, macro-F1, top-3 accuracy, expected
   calibration error, per-sign F1, confusion matrix, and a logistic-regression baseline.
6. **Train the final models** (letters: 37 classes, digits: 10 classes) on all signers. Architecture:
   178 → 256 → 128 → C, ReLU, dropout 0.3, AdamW, cosine schedule, label smoothing 0.05, 40 epochs, batch 512.
7. **Export:** raw float32 weights (`bdsl-*.bin` + `.json`, used by the app), ONNX + int8 ONNX (for the model
   card), per-sign templates (median skeleton + joint-angle spread, used by the coach and all drawings),
   demo landmarks, golden vectors, `metrics.json`, and contact sheets used to verify the label mapping
   ([`LABELS.md`](LABELS.md)).

Letters and digits are separate models because the paper reports that some digit signs are identical to
letter signs; the app always knows which mode it is in.

## Reproduce

```bash
pip install kaggle            # needs Python 3.11+
export KAGGLE_API_TOKEN=...   # never commit this
# set "id" in kaggle/kernel-metadata.json to <your-username>/hatekhori-bdsl47-train
kaggle kernels push -p ml/kaggle --accelerator NvidiaTeslaT4   # request T4 explicitly: the old default queues forever
kaggle kernels status <your-username>/hatekhori-bdsl47-train
kaggle kernels output <your-username>/hatekhori-bdsl47-train -p ml/output
```

Then copy `bdsl-letters.{bin,json}`, `bdsl-digits.{bin,json}`, `templates.json`, `demo.json` and
`metrics.json` into `public/models/`, and `golden.json` into `src/ml/__fixtures__/`.

Run time on Kaggle: about 30 minutes, most of it landmark extraction (CPU) and the 10-fold
cross-validation. The GPU only speeds up the MLP training; the models are tiny (~60k parameters).

## Ablation: how v2 was chosen

`ml/experiments/ablate.py` re-runs leave-one-signer-out evaluation locally on the extracted landmarks
(`bdsl47_landmarks.npz`), changing one thing at a time. Screening settings (20 epochs, 1 augmented copy),
letter signs, 37,062 samples:

| Variant | Accuracy | Top-3 | Verdict |
|---|---|---|---|
| v1 (camera-frame coords + angles + tip distances, trust every handedness guess) | 81.1 % | 96.8 % | baseline |
| + mirror only when MediaPipe is ≥ 90 % sure of "Left" | 81.2 % | 96.7 % | kept — removes a live-app failure mode |
| + palm-frame (rotation-invariant) shape + explicit orientation | 82.9 % | 96.9 % | kept |
| + bone directions, thumb-contact and curl features | 84.3 % | 97.4 % | kept |
| + ±20° 3-D rotation augmentation | **84.4 %** | 97.3 % | **kept → v2** |
| + random finger-length augmentation | 83.3 % | 97.4 % | dropped |
| wider network (512 → 256) | 84.8 % | 97.3 % | dropped: +0.4 for 4× weights |
| 3-model seed ensemble | 84.8 % | 97.6 % | dropped: +0.4 for 3× compute and downloads |

### Data audit

- **Handedness:** 404 of 47,069 samples were labelled "Left" (mean confidence 0.82 vs 0.97 for "Right") in an
  all-right-handed dataset; 150 were on গ. v1 mirrored all of them.
- **Portrait images (4,842):** all from one signer's camera; hands are upright — not an error.
- **Scale:** only 8 samples had a collapsed 2-D palm length; no extreme feature values.
- **Labels:** the per-signer error analysis flagged cells such as male-14 জ (0 % correct, predicted খ) and
  male-16 থ (0 %, predicted ঠ). We pulled the actual images: none were mislabelled — they are signing
  variants (e.g. a horizontal hand, a missing thumb contact) and sign pairs that differ only by orientation
  (ড/ঝ) or a subtle contact (ঞ/চ). We kept every sample.
