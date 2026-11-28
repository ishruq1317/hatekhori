# ML pipeline

Everything that produces `public/models/*` lives in [`kaggle/train.py`](kaggle/train.py) and runs as a
Kaggle script kernel.

## What it does

1. **Discover** every BdSL47 image and read its signer (from the `User NN - Gender, Age` folder) and its
   sign number (`signNN`). Sign 00–36 are letter signs (অ … ঁ), 37–46 are digits ০–৯ (Rayeed et al., 2023).
2. **Re-extract landmarks** with MediaPipe Hand Landmarker **1.2.3**, using the *same* `hand_landmarker.task`
   file the browser loads. The dataset ships landmarks from MediaPipe 0.10.5; re-extracting avoids a silent
   train/serve mismatch.
3. **Canonicalise** each hand: multiply x/y by the image width/height (aspect-correct), mirror left hands into
   a right-hand frame, move the wrist to the origin, divide by palm length (wrist → middle-finger knuckle).
4. **Features (88):** 63 canonical coordinates + 15 joint angles + 10 fingertip-to-fingertip distances.
   `src/ml/features.ts` is a line-by-line port; `golden.json` proves both produce the same numbers.
5. **Evaluate leave-one-signer-out.** For each signer: train on everyone else (with rotation / depth / noise
   augmentation), test on the held-out person. Reported: accuracy, macro-F1, top-3 accuracy, expected
   calibration error, per-sign F1, confusion matrix, and a logistic-regression baseline.
6. **Train the final models** (letters: 37 classes, digits: 10 classes) on all signers. Architecture:
   88 → 256 → 128 → C, ReLU, dropout 0.3, AdamW, cosine schedule, label smoothing 0.05, 40 epochs.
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
