# Third-party notices

Hatekhori's own code is MIT-licensed (see `LICENSE`). Everything below belongs to its authors and is used under its own licence.

## Datasets

| Asset                                                                        | Use in Hatekhori                                                                                                                     | Licence       | Source / attribution                                                                                                                                                                                                                                                                                                                     |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **BdSL47** — "A complete depth-based Bangla sign alphabet and digit dataset" | Training and evaluation data for both recognisers; per-sign templates; demo replay landmarks (`public/models/demo.json`)             | **CC BY 4.0** | S. M. Rayeed, S. T. Tuba, H. Mahmud, M. H. U. Mazumder, S. H. Mukta, K. Hasan. _Data in Brief_ 51 (2023) 109799. Data: Mendeley Data, doi:[10.17632/pbb3w3f92y.3](https://doi.org/10.17632/pbb3w3f92y.3). Read on Kaggle through the mirror `sada335/bdsl-47-dataset` (the original Mendeley server returned HTTP 502 during the build). |
| **KU-BdSL** — Khulna University Bengali Sign Language dataset                | Only used to cross-check which Bangla letter each BdSL47 sign stands for (contact sheets). Not used to train or evaluate the models. | **CC BY 4.0** | Mendeley Data, doi:[10.17632/scpvm2nbkm](https://doi.org/10.17632/scpvm2nbkm). Read on Kaggle through the mirror `mdshahariarhossain/ku-bdsl-eee385l-dataset`.                                                                                                                                                                           |

Changes made to BdSL47: we re-extracted hand landmarks from the original images with MediaPipe 1.2.3, normalised them, and derived features, templates and model weights from them. No original images are redistributed.

## Pretrained models

| Asset                                                                                       | Use                                                                       | Licence    | Source                                                                           |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------------- |
| MediaPipe **Hand Landmarker** (`hand_landmarker.task`, float16 v1, SHA-256 `fbc2a300…cde1`) | Finds 21 hand landmarks, both during training (Python) and in the browser | Apache-2.0 | Google — <https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker> |

The two BdSL recognisers (`public/models/bdsl-letters.*`, `bdsl-digits.*`) were trained by us; see `ml/README.md`.

## Runtime libraries (shipped to the browser)

| Package                                               | Version | Licence     |
| ----------------------------------------------------- | ------- | ----------- |
| react, react-dom                                      | 19.3.1  | MIT         |
| react-router                                          | 7.18.7  | MIT         |
| @mediapipe/tasks-vision (JS + WebAssembly runtime)    | 1.2.3   | Apache-2.0  |
| @fontsource-variable/anek-bangla — _Anek Bangla_ font | 5.3.0   | SIL OFL 1.1 |
| @fontsource/tiro-bangla — _Tiro Bangla_ font          | 5.3.0   | SIL OFL 1.1 |

## Development tools (not shipped)

| Package                                  | Licence           |
| ---------------------------------------- | ----------------- |
| vite 8.4, @vitejs/plugin-react 6.3       | MIT               |
| tailwindcss 4.3, @tailwindcss/vite 4.3   | MIT               |
| typescript 7.0                           | Apache-2.0        |
| vitest 5.1                               | MIT               |
| @biomejs/biome 2.6                       | MIT OR Apache-2.0 |
| @playwright/test 1.65                    | Apache-2.0        |
| @axe-core/playwright 4.14, axe-core 4.14 | MPL-2.0           |
| gitleaks-action (CI)                     | MIT               |

## Training environment (Kaggle)

mediapipe 1.2.3 (Apache-2.0), NumPy (BSD-3-Clause), scikit-learn (BSD-3-Clause), PyTorch (BSD-3-Clause), ONNX (Apache-2.0), ONNX Runtime (MIT), Pillow (MIT-CMU).

## Icons and artwork

All icons, the logo and the "Chalk & Slate" visual design were drawn for this project (MIT, as part of this repository).
