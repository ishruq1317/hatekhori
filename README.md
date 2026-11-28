<div align="center">

# হাতেখড়ি · Hatekhori

**Learn Bangla Sign Language with your hands — coached live by on-device AI.**

[Live app](https://hatekhori-q4g6.vercel.app) · [Model card](https://huggingface.co/ishruq/hatekhori-bdsl47) · [How it works](https://hatekhori-q4g6.vercel.app/how-it-works)

No sign-up, no login — open the link and start. Camera video never leaves your device.

</div>

---

## Theme & categories (TechArenaX Vibe Coding Challenge S01)

- **Theme 01 — Empower People**
- **Primary category:** Accessibility & Digital Inclusion
- **Secondary category:** Education & Skill Development

_হাতেখড়ি_ (hatekhori) is the Bengali ceremony in which a child writes their first letters in chalk. Here, the hand itself is the chalk.

## The problem

- Bangladesh has an estimated **2.6 million to 13.7 million** people living with deafness or hearing loss (estimates vary with the definition; see _Deafness in Bangladesh_, Wikipedia, and BdSL research literature).
- **Over 90 % of deaf children are born to hearing parents** (US data — Mitchell & Karchmer, 2004), so the communication gap starts at home.
- A **severe shortage of accredited Bangla Sign Language (BdSL) interpreters** is reported nationwide (TBS News, Dhaka Tribune).
- Existing BdSL resources (e.g. the UNDP Sign Language e-Dictionary, YouTube videos) are **one-way**: they show a sign but cannot tell a learner whether _their_ hand is right. We found no BdSL tool that gives live feedback; global apps teach ASL/BSL, not BdSL.

## Who it is for

Hearing people around a deaf child — **parents, siblings, teachers, classmates, and front-desk staff** in clinics and NGOs — who want to fingerspell names, numbers and words in BdSL and know they are doing it right.

## How a user uses each feature

| Feature                         | What the user does                                                                                                                                                                                                             | What it is for                                                               |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| **Guided first sign** (Home)    | Clicks _Try your first sign_ → allows the camera → copies the handshape for অ. Or clicks _No camera? Watch the demo_.                                                                                                          | Value within seconds, no account.                                            |
| **Learn path**                  | Opens _Learn_, picks a lesson (5 signs each; 37 letter signs + 10 digits), clicks any sign. Each tile shows New / Learning / Mastered.                                                                                         | A structured route through the whole BdSL fingerspelling alphabet.           |
| **Live Coach**                  | Shows the sign to the camera. Sees their hand skeleton, a match ring, and coaching such as _"Index finger: curl it more"_ with that finger highlighted. Holding the correct sign for ~1 s passes it and (optionally) moves on. | Replaces the missing teacher: tells you _what_ to fix, not just right/wrong. |
| **Practice**                    | Chooses _Sign it_ (camera prompts a letter) or _Recognise it_ (no camera: see a handshape, pick the letter). Spaced repetition brings back weak signs.                                                                         | Long-term retention; works for people without a camera.                      |
| **Fingerspell board**           | Signs letters one after another; each held sign is appended as Bangla text. Can add spaces, delete, swap between letters that share a handshape, and copy the text.                                                            | Spelling a name or word in real time.                                        |
| **Text → Sign**                 | Types a Bangla name or word (or taps an example). Sees each letter as a handshape card and plays them in order at three speeds. Approximations (vowel signs, conjuncts, unsupported characters) are visibly flagged.           | Hearing people learning how to fingerspell what they want to say.            |
| **Demo hands**                  | Clicks _Use demo hands_ on any camera screen. Real hand landmarks from the BdSL47 dataset are replayed through the same recogniser.                                                                                            | Judges/users without a webcam can still see everything work.                 |
| **How it works**                | Reads the pipeline, live evaluation numbers (per signer, per sign, most-confused pairs), limitations, privacy and credits.                                                                                                     | Transparency and honest claims.                                              |
| **বাংলা / English, light / dark** | Toggles in the header; the choice is remembered.                                                                                                                                                                               | Inclusion and comfort.                                                       |

## Working vs. planned — honest status

| Status                 | Item                                                                                                                     |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| ✅ Working             | All features in the table above, on desktop and mobile browsers                                                          |
| ✅ Working             | On-device recognition of **47 static, one-handed BdSL signs** (37 letter signs, 10 digits)                               |
| ✅ Working             | Finger-level corrective feedback, spaced repetition, offline use after first visit                                       |
| ⚠️ Limitation          | Several Bangla letters share one handshape in BdSL47 — the app shows them together and lets you pick                     |
| ⚠️ Limitation          | Kar (vowel signs) are shown with their full vowel's handshape; conjuncts are split into letters (both flagged in the UI) |
| 🗓️ Planned (not built) | Word-level and moving signs, two-handed signs, sentence translation, user accounts / cloud sync                          |

Hatekhori is a **learning tool for fingerspelling, not a sign-language translator**.

## How it works

```mermaid
flowchart LR
  subgraph Browser["Your browser — nothing is uploaded"]
    C[Camera frame] --> M["MediaPipe Hand Landmarker<br/>(WASM, self-hosted)"]
    M -->|21 landmarks| N["Palm frame<br/>aspect · confident-only mirroring · rotation-invariant"]
    N --> F["178 features<br/>palm-frame shape + orientation + angles + contact cues"]
    F --> R["BdSL recogniser<br/>(our MLP, ~60k params)"]
    R --> S["Smoothing + hold-to-confirm"]
    N --> K["Coach: joint angles vs. sign template"]
    S --> UI[UI + screen-reader announcements]
    K --> UI
    UI --> P[(Progress in localStorage)]
  end
  subgraph Kaggle["Offline training on Kaggle"]
    D[BdSL47 images] --> X[Re-extract landmarks<br/>same MediaPipe model] --> T[Leave-one-signer-out eval<br/>+ final training] --> W[weights · templates · metrics]
  end
  W -->|static files| R
```

### ML results (leave-one-signer-out — every test person is unseen)

| Model                     | Test signers              | Accuracy                      | Macro-F1 | Top-3     | Calibration error | Baseline (logistic regression) |
| ------------------------- | ------------------------- | ----------------------------- | -------- | --------- | ----------------- | ------------------------------ |
| Letter signs (37 classes) | 7 groups · 37,062 samples | **85.3%** (folds 79.5%–90.7%) | 85.2%    | **97.4%** | 0.031             | 80.5%                          |
| Digit signs (10 classes)  | 7 groups · 10,007 samples | **99.7%**                     | 99.7%    | 100.0%    | 0.045             | 99.3%                          |

**v2 vs v1.** A data audit found that v1 trusted MediaPipe's left/right guess and mirrored 404 correct right
hands. v2 mirrors only confident "Left" guesses, describes each hand in its own palm frame (tilt-proof), and
adds thumb-contact and finger-curl features. Letter accuracy rose from 82.9 % to **85.3%**, and every
held-out signer improved (weakest 76.1 % → 79.5%). Full ablation and audit: [`ml/README.md`](ml/README.md#ablation-how-v2-was-chosen).

- Hand landmarks were found in **47,069 of 47,212** images (99.7 %).
- _Groups:_ signers who share the same age and gender label in the dataset folders are held out **together**.
  That is stricter, never easier.
- The original paper reports 97.8 % F1 on a **random** split, where the same people appear in training and
  test data. Our numbers are what a new person should expect. The remaining errors come from signing
  variants (e.g. one signer makes থ/ঢ/ং with a horizontal hand) and sign pairs that differ only by orientation
  (ড/ঝ) or a subtle thumb contact (ঞ/চ). Top-3 accuracy (97.4%) keeps the coach's hints useful.
- Model size: ~80k parameters, ~330 KB per model; inference < 1 ms in the browser.
- Training ran on Kaggle (free tier, CPU) with MediaPipe 1.2.3, PyTorch 2.11.0+cpu, Python 3.13.18.

Details, reproduction steps and design choices: [`ml/README.md`](ml/README.md). Label mapping verification: [`ml/LABELS.md`](ml/LABELS.md).

## Accessibility

WCAG 2.1 AA was a design input, not an afterthought:

- Every text/background pair meets AA contrast in both themes (most exceed 7:1); automated axe-core checks run on every page in CI.
- Full keyboard use, visible 3 px focus rings, skip link, landmarks, focus moved to the page heading on navigation.
- Recognition results and coaching tips are announced through a polite live region; the match ring is decorative and duplicated in text.
- `prefers-reduced-motion` respected; `lang="bn"` on all Bangla text for correct screen-reader pronunciation.
- **Every camera task has a no-camera alternative** (demo hands, _Mark as practised_, the _Recognise it_ quiz).
- The app needs no sound at all — it is usable by deaf learners too.

## Privacy & security

- No backend, no database, no accounts, no cookies, no analytics. Hand tracking and recognition run in WebAssembly in the browser.
- The deployed app contains **no secrets** at all. Training tokens (Kaggle, Hugging Face) live outside the repository; a pre-commit hook, `gitleaks` in CI and a scan of the built bundle block anything token-shaped.
- Security headers via `vercel.json`; the camera permission policy is limited to this origin.

## Tech stack

| Layer         | Choice                                                  | Why                                                 |
| ------------- | ------------------------------------------------------- | --------------------------------------------------- |
| App           | React 19 + TypeScript (strict) + Vite 8                 | Fast static SPA, zero server to sleep or rate-limit |
| Styling       | Tailwind CSS 4 + CSS design tokens                      | "Chalk & Slate" theme, light/dark                   |
| Hand tracking | MediaPipe Tasks Vision 1.2.3 (self-hosted WASM + model) | Same model in training and production               |
| Recogniser    | Our MLP, ~40-line TypeScript inference                  | No 10 MB inference runtime for judges to download   |
| Training      | Python on Kaggle (MediaPipe, PyTorch, scikit-learn)     | Reproducible, $0                                    |
| Hosting       | Vercel (static CDN)                                     | Never sleeps, no cold starts                        |
| Quality       | Biome, Vitest, Playwright + axe-core, GitHub Actions    | Lint, unit, end-to-end and accessibility tests      |

## Run locally

```bash
git clone https://github.com/ishruq1317/hatekhori.git
cd hatekhori
npm install
npm run dev        # http://localhost:5173  (camera works on localhost)
```

| Command                              | What it does                                                                                         |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `npm test`                           | Unit tests (features ↔ Python parity, MLP, coach, smoothing, spaced repetition, Bangla segmentation) |
| `npm run e2e`                        | Builds, serves and runs Playwright end-to-end + axe accessibility tests (desktop + mobile)           |
| `npm run lint` / `npm run typecheck` | Biome and TypeScript                                                                                 |
| `npm run build`                      | Production build into `dist/`                                                                        |

## Project structure

```
src/
  ml/          features (port of the Python pipeline), MLP inference, coach, smoothing, MediaPipe wrapper
  lib/         spaced repetition, Bangla text → sign segmentation, safe storage
  data/        sign catalogue, model asset loaders
  components/  layout, camera stage, hand skeleton, confidence ring, icons
  pages/       Home, Learn, Coach, Practice, Fingerspell, Text → Sign, How it works
  i18n/        English + Bangla strings
public/models/ hand tracker, our weights, templates, demo landmarks, metrics
ml/            Kaggle training pipeline and label verification
e2e/           Playwright tests
```

## AI tools used (full transparency)

| Tool                                               | How it was used                                                                |
| -------------------------------------------------- | ------------------------------------------------------------------------------ |
| **Claude Code — Claude Opus 5.5** (Anthropic)      | Primary engineer: architecture, all code, ML pipeline, tests, docs, deployment |
| **Claude Fable 5.2** (Anthropic)                   | One planning consultation during concept selection (advice only, no code)      |
| **Claude Sonnet 5.5 / Haiku 5.5** (Anthropic)      | Research helpers: dataset licences, statistics, free-tier limits               |
| **MediaPipe Hand Landmarker** (Google, pretrained) | Hand landmark detection in training and in the app                             |
| **Our BdSL recognisers**                           | Trained by us on Kaggle from BdSL47 — not a third-party model                  |

No generative AI runs inside the app; there is no LLM call at runtime.

## Credits

BdSL47 dataset — Rayeed, Tuba, Mahmud, Mazumder, Mukta & Hasan, _Data in Brief_ 51 (2023) 109799, CC BY 4.0. Full licence list: [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

Code: MIT © 2026 ishruq1317.
