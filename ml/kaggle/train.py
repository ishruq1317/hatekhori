"""Hatekhori — BdSL47 landmark extraction + signer-independent training (runs on Kaggle).

Pipeline
  1. Re-extract 21 hand landmarks from every BdSL47 image with MediaPipe HandLandmarker
     1.2.3 — the SAME model file the browser app uses (train/serve consistency).
  2. Canonicalise (aspect-correct, mirror left hands, wrist origin, palm scale) and build
     88 features (63 coords + 15 joint angles + 10 fingertip distances). The browser
     re-implements exactly this in src/ml/features.ts; golden.json proves parity.
  3. Leave-one-signer-out (LOSO) evaluation: every test signer is unseen in training.
  4. Train final letters (37) and digits (10) MLPs on all signers; export float32 weights,
     ONNX, per-sign templates for the coach, demo samples and metrics.json.
  5. Contact sheets of BdSL47 and KU-BdSL (Unicode-named folders) to verify the
     sign-index -> Bangla letter mapping visually.

Datasets (attached as Kaggle inputs): BdSL47 (CC BY 4.0, doi:10.17632/pbb3w3f92y.3) via
mirror sada335/bdsl-47-dataset; KU-BdSL (CC BY 4.0, doi:10.17632/scpvm2nbkm) via mirror
mdshahariarhossain/ku-bdsl-eee385l-dataset (used only for label verification).
"""

import json
import os
import random
import re
import subprocess
import sys
import time
import urllib.request
from collections import Counter, defaultdict
from multiprocessing import Pool
from pathlib import Path

subprocess.run([sys.executable, "-m", "pip", "install", "-q", "mediapipe==1.2.3"], check=True)

import numpy as np  # noqa: E402
import mediapipe as mp  # noqa: E402
from mediapipe.tasks.python import vision  # noqa: E402
from mediapipe.tasks.python.core.base_options import BaseOptions  # noqa: E402

SEED = 1317
random.seed(SEED)
np.random.seed(SEED)
T0 = time.time()
OUT = Path("/kaggle/working")
MODEL_URL = (
    "https://storage.googleapis.com/mediapipe-models/hand_landmarker/"
    "hand_landmarker/float16/1/hand_landmarker.task"
)
MODEL_PATH = Path("/tmp/hand_landmarker.task")
N_DIGIT_OFFSET = 37  # paper: Sign 00..36 = letters (অ..ঁ), Sign 37..46 = digits ০..৯


def log(*a):
    print(f"[{time.time() - T0:7.1f}s]", *a, flush=True)


# ---------------------------------------------------------------- 1. discover files
def find_root(marker: str) -> Path | None:
    for dirpath, dirnames, _ in os.walk("/kaggle/input"):
        for d in dirnames:
            if marker.lower() in d.lower():
                return Path(dirpath) / d
    return None


def discover_bdsl47():
    root = find_root("BdSL47 A Complete Depth-based")
    assert root, "BdSL47 root not found under /kaggle/input"
    items = []
    for p in root.rglob("*"):
        if p.suffix.lower() not in (".jpg", ".jpeg", ".png"):
            continue
        parts = [x for x in p.relative_to(root).parts]
        subset = "digits" if "digit" in parts[0].lower() else "letters"
        user_part = next((x for x in parts if re.match(r"(?i)user", x)), None)
        sign_part = next((x for x in parts[1:] if re.match(r"(?i)sign\s*_?-?\s*\d+$", x)), None)
        if user_part is None or sign_part is None:
            continue
        idx = int(re.search(r"(\d+)$", sign_part).group(1))
        if subset == "digits" and idx < 10:
            idx += N_DIGIT_OFFSET
        # Signer identity = "(gender, age)" descriptor so the same person groups across subsets.
        m = re.search(r"(?i)(female|male)\D*(\d+)", user_part)
        signer = f"{m.group(1).lower()}-{m.group(2)}" if m else f"{subset}-{user_part}"
        items.append((str(p), subset, signer, idx))
    log("BdSL47 images:", len(items))
    log("  per subset:", Counter(i[1] for i in items))
    log("  signers:", sorted(Counter(i[2] for i in items).items()))
    log("  classes:", sorted(Counter(i[3] for i in items)))
    return items


def discover_ku():
    root = find_root("KU-BdSL")
    if not root:
        log("KU-BdSL not attached; skipping")
        return []
    items = []
    for p in root.rglob("*"):
        if p.suffix.lower() not in (".jpg", ".jpeg", ".png"):
            continue
        parts = p.relative_to(root).parts
        if not any(x.upper() == "USLD" for x in parts):
            continue
        cp = next((int(x) for x in parts if x.isdigit() and 2432 <= int(x) <= 2559), None)
        if cp is not None:
            items.append((str(p), "ku", "ku", cp))
    log("KU-BdSL USLD images:", len(items), "classes:", sorted(Counter(i[3] for i in items)))
    return items


# ---------------------------------------------------------------- 2. extraction
_det = None


def _init():
    global _det
    opts = vision.HandLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=str(MODEL_PATH)),
        running_mode=vision.RunningMode.IMAGE,
        num_hands=1,
        min_hand_detection_confidence=0.3,
        min_hand_presence_confidence=0.3,
    )
    _det = vision.HandLandmarker.create_from_options(opts)


def _extract(path):
    try:
        img = mp.Image.create_from_file(path)
        r = _det.detect(img)
        if not r.hand_landmarks:
            return None
        lm = r.hand_landmarks[0]
        h = r.handedness[0][0]
        return (
            h.category_name,
            float(h.score),
            [c for p in lm for c in (p.x, p.y, p.z)],
            img.width,
            img.height,
        )
    except Exception:  # unreadable image: counted as a failure
        return None


def extract(items, tag):
    with Pool(os.cpu_count(), initializer=_init) as pool:
        res = pool.map(_extract, [i[0] for i in items], chunksize=64)
    keep = [(it, r) for it, r in zip(items, res) if r is not None]
    log(f"{tag}: detected {len(keep)}/{len(items)} ({100 * len(keep) / max(1, len(items)):.2f}%)")
    return keep, len(items)


# ---------------------------------------------------------------- 3. features (mirrored in TS: src/ml/features.ts)
# v2, chosen by ml/experiments/ablate.py (leave-one-signer-out):
#  - mirror a hand only when MediaPipe is >= 90% sure it is a left hand (its guesses wobble on some poses;
#    v1 trusted every guess and mirrored 404 correct right hands)
#  - describe the hand in its own palm frame (rotation-invariant) and keep the palm orientation explicitly
#  - contact/curl cues: bone directions, thumb-tip distance to every finger joint, fingertip-to-palm
#  - 3-D rotation augmentation
CHAINS = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [0, 9, 10, 11, 12], [0, 13, 14, 15, 16], [0, 17, 18, 19, 20]]
TIPS = [4, 8, 12, 16, 20]
TIP_PAIRS = [(a, b) for i, a in enumerate(TIPS) for b in TIPS[i + 1 :]]
BONES = [(a, b) for ch in CHAINS for a, b in zip(ch[:-1], ch[1:])]
LEFT_CONFIDENCE = 0.9


def effective_handed(handed, score):
    return "Left" if handed == "Left" and score >= LEFT_CONFIDENCE else "Right"


def centred(lm63, w, h, handed, score):
    """Raw normalised landmarks -> (21,3) pixel-aspect hand in a right-hand frame, wrist at the origin."""
    p = np.asarray(lm63, dtype=np.float64).reshape(21, 3).copy()
    p[:, 0] *= w
    p[:, 1] *= h
    p[:, 2] *= w  # MediaPipe: z uses roughly the same scale as x
    if effective_handed(handed, score) == "Left":
        p[:, 0] = -p[:, 0]
    return p - p[0]


def display_canonical(c):
    """Camera-aligned hand scaled by palm length: used only for the drawings/templates in the app."""
    return c / max(np.linalg.norm(c[9, :2]), 1e-6)


def _norm(v):
    return np.linalg.norm(v, axis=-1)


def palm_frame(c):
    """(n,21,3) centred hands -> local shape in the palm's own axes (palm size 1) and the axes R (n,3,3)."""
    scale = (_norm(c[:, 5]) + _norm(c[:, 9]) + _norm(c[:, 17])) / 3
    q = c / np.maximum(scale, 1e-6)[:, None, None]
    y = q[:, 9] / np.maximum(_norm(q[:, 9]), 1e-9)[:, None]
    x = q[:, 17] - q[:, 5]
    x = x - (x * y).sum(1, keepdims=True) * y
    x = x / np.maximum(_norm(x), 1e-9)[:, None]
    z = np.cross(x, y)
    R = np.stack([x, y, z], 1)
    return np.einsum("nij,nkj->nki", R, q), R


def angles_batch(c):
    out = []
    for ch in CHAINS:
        for j in range(1, 4):
            v1 = c[:, ch[j - 1]] - c[:, ch[j]]
            v2 = c[:, ch[j + 1]] - c[:, ch[j]]
            cos = (v1 * v2).sum(1) / np.maximum(_norm(v1) * _norm(v2), 1e-9)
            out.append(np.arccos(np.clip(cos, -1, 1)) / np.pi)
    return np.stack(out, 1)


def features_batch(c):
    """(n,21,3) centred hands -> (n,178) features."""
    local, R = palm_frame(c)
    n = len(c)
    bones = np.stack([local[:, b] - local[:, a] for a, b in BONES], 1)
    bones = bones / np.maximum(_norm(bones), 1e-9)[:, :, None]
    thumb = np.stack([_norm(local[:, 4] - local[:, k]) for k in range(5, 21)], 1)
    pc = local[:, [0, 5, 9, 13, 17]].mean(1)
    curl = np.stack([_norm(local[:, t] - pc) for t in TIPS], 1)
    tips = np.stack([_norm(local[:, a] - local[:, b]) for a, b in TIP_PAIRS], 1)
    return np.concatenate([local.reshape(n, -1), R.reshape(n, -1), angles_batch(local),
                           bones.reshape(n, -1), thumb, curl, tips], 1)


def _rot(axis, deg):
    t = np.deg2rad(deg)
    co, si = np.cos(t), np.sin(t)
    return np.array({"x": [[1, 0, 0], [0, co, -si], [0, si, co]],
                     "y": [[co, 0, si], [0, 1, 0], [-si, 0, co]],
                     "z": [[co, -si, 0], [si, co, 0], [0, 0, 1]]}[axis])


def augment_batch(c, rng):
    """Random 3-D rotation (+-20 deg about each axis) + landmark noise of 2% palm length."""
    out = np.empty_like(c)
    for i in range(len(c)):
        R = _rot("z", rng.uniform(-20, 20)) @ _rot("x", rng.uniform(-20, 20)) @ _rot("y", rng.uniform(-20, 20))
        out[i] = c[i] @ R.T
    sigma = 0.02 * _norm(out[:, 9])[:, None, None]
    return out + rng.normal(0, 1, out.shape) * sigma


# ---------------------------------------------------------------- 4. models
import torch  # noqa: E402
import torch.nn as nn  # noqa: E402
from sklearn.linear_model import LogisticRegression  # noqa: E402
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score  # noqa: E402

# Chosen in main() AFTER the extraction pool has forked: initialising CUDA before fork() corrupts
# the GPU context in the parent (the first GPU run died with SIGFPE).
DEV = "cpu"


class MLP(nn.Module):
    def __init__(self, d_in, n_out):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(d_in, 256), nn.ReLU(), nn.Dropout(0.3),
            nn.Linear(256, 128), nn.ReLU(), nn.Dropout(0.3),
            nn.Linear(128, n_out),
        )

    def forward(self, x):
        return self.net(x)


def build_xy(cents, labels, rng, n_aug):
    """cents: (n,21,3) centred hands. Returns features of the originals, then n_aug augmented copies."""
    xs = [features_batch(cents)] + [features_batch(augment_batch(cents, rng)) for _ in range(n_aug)]
    return np.concatenate(xs).astype(np.float32), np.tile(np.asarray(labels, np.int64), n_aug + 1)


def train_mlp(x, y, n_out, epochs=40):
    mu, sd = x.mean(0), x.std(0) + 1e-6
    xt = torch.tensor((x - mu) / sd, device=DEV)
    yt = torch.tensor(y, device=DEV)
    torch.manual_seed(SEED)
    model = MLP(x.shape[1], n_out).to(DEV)
    opt = torch.optim.AdamW(model.parameters(), lr=1e-3, weight_decay=1e-4)
    sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, epochs)
    lossf = nn.CrossEntropyLoss(label_smoothing=0.05)
    for _ in range(epochs):
        model.train()
        perm = torch.randperm(len(xt), device=DEV)
        for i in range(0, len(xt), 512):
            b = perm[i : i + 512]
            opt.zero_grad()
            lossf(model(xt[b]), yt[b]).backward()
            opt.step()
        sched.step()
    model.eval()
    return model, mu, sd


def predict(model, mu, sd, x):
    with torch.no_grad():
        logits = model(torch.tensor((x - mu) / sd, device=DEV)).cpu().numpy()
    e = np.exp(logits - logits.max(1, keepdims=True))
    return logits, e / e.sum(1, keepdims=True)


def ece(probs, y, bins=15):
    conf, pred = probs.max(1), probs.argmax(1)
    edges = np.linspace(0, 1, bins + 1)
    total = 0.0
    for lo, hi in zip(edges[:-1], edges[1:]):
        m = (conf > lo) & (conf <= hi)
        if m.any():
            total += m.mean() * abs((pred[m] == y[m]).mean() - conf[m].mean())
    return float(total)


def loso(cents, labels, signers, n_out, tag):
    rng = np.random.default_rng(SEED)
    labels, signers = np.asarray(labels), np.asarray(signers)
    folds, all_y, all_p, all_lr = [], [], [], []
    for s in sorted(set(signers)):
        tr = np.where(signers != s)[0]
        te = np.where(signers == s)[0]
        xtr, ytr = build_xy(cents[tr], labels[tr], rng, n_aug=3)
        xte, yte = build_xy(cents[te], labels[te], rng, n_aug=0)
        model, mu, sd = train_mlp(xtr, ytr, n_out)
        _, probs = predict(model, mu, sd, xte)
        n0 = len(tr)  # un-augmented rows only for the linear baseline
        lr = LogisticRegression(max_iter=3000).fit((xtr[:n0] - mu) / sd, ytr[:n0])
        lr_pred = lr.predict((xte - mu) / sd)
        pred = probs.argmax(1)
        folds.append({
            "signer": s, "n": int(len(te)),
            "acc": float(accuracy_score(yte, pred)),
            "macro_f1": float(f1_score(yte, pred, average="macro", labels=sorted(set(yte)))),
            "baseline_lr_acc": float(accuracy_score(yte, lr_pred)),
        })
        log(f"{tag} LOSO {s}: acc={folds[-1]['acc']:.4f} f1={folds[-1]['macro_f1']:.4f} lr={folds[-1]['baseline_lr_acc']:.4f}")
        all_y.append(yte), all_p.append(probs), all_lr.append(lr_pred)
    y, p, lrp = np.concatenate(all_y), np.concatenate(all_p), np.concatenate(all_lr)
    pred = p.argmax(1)
    top3 = float(np.mean([yy in np.argsort(-pp)[:3] for yy, pp in zip(y, p)]))
    per_class = f1_score(y, pred, average=None, labels=list(range(n_out)))
    return {
        "folds": folds,
        "pooled": {
            "acc": float(accuracy_score(y, pred)),
            "macro_f1": float(f1_score(y, pred, average="macro")),
            "top3_acc": top3,
            "ece": ece(p, y),
            "baseline_lr_acc": float(accuracy_score(y, lrp)),
            "baseline_lr_macro_f1": float(f1_score(y, lrp, average="macro")),
        },
        "fold_acc_mean": float(np.mean([f["acc"] for f in folds])),
        "fold_acc_std": float(np.std([f["acc"] for f in folds])),
        "fold_f1_mean": float(np.mean([f["macro_f1"] for f in folds])),
        "fold_f1_std": float(np.std([f["macro_f1"] for f in folds])),
        "per_class_f1": [float(v) for v in per_class],
        "confusion": confusion_matrix(y, pred, labels=list(range(n_out))).tolist(),
    }


def export_model(model, mu, sd, name, labels):
    layers = [m for m in model.net if isinstance(m, nn.Linear)]
    blobs, shapes = [], []
    for L in layers:
        w = L.weight.detach().cpu().numpy().astype(np.float32)  # (out, in)
        b = L.bias.detach().cpu().numpy().astype(np.float32)
        blobs += [w.ravel(), b]
        shapes.append([int(w.shape[0]), int(w.shape[1])])
    blob = np.concatenate([mu.astype(np.float32), sd.astype(np.float32)] + blobs)
    (OUT / f"{name}.bin").write_bytes(blob.astype("<f4").tobytes())
    meta = {"name": name, "inputDim": int(len(mu)), "layers": shapes, "labels": labels,
            "layout": "mean[in], std[in], then per layer W[out*in] row-major, b[out]; ReLU between layers"}
    (OUT / f"{name}.json").write_text(json.dumps(meta))
    # ONNX for the Hugging Face model card / interoperability
    try:
        subprocess.run([sys.executable, "-m", "pip", "install", "-q", "onnx", "onnxruntime"], check=True)

        class WithNorm(nn.Module):
            def __init__(self, m):
                super().__init__()
                self.m = m
                self.register_buffer("mu", torch.tensor(mu, dtype=torch.float32))
                self.register_buffer("sd", torch.tensor(sd, dtype=torch.float32))

            def forward(self, x):
                return torch.softmax(self.m((x - self.mu) / self.sd), dim=-1)

        wrapped = WithNorm(model.cpu()).eval()
        torch.onnx.export(wrapped, torch.zeros(1, len(mu)), str(OUT / f"{name}.onnx"),
                          input_names=["features"], output_names=["probs"],
                          dynamic_axes={"features": {0: "batch"}, "probs": {0: "batch"}},
                          opset_version=17, dynamo=False)
        from onnxruntime.quantization import QuantType, quantize_dynamic
        quantize_dynamic(str(OUT / f"{name}.onnx"), str(OUT / f"{name}.int8.onnx"), weight_type=QuantType.QInt8)
        model.to(DEV)
        log("ONNX exported:", name)
    except Exception as e:  # ONNX is a bonus artifact; the app uses the .bin weights
        log("ONNX export failed:", repr(e))
        model.to(DEV)


# ---------------------------------------------------------------- 5. contact sheets
def contact_sheets(kept, tag, label_fn, classes, per_row=4, rows_per_sheet=10):
    from PIL import Image, ImageDraw
    by_cls = defaultdict(list)
    for it, r in kept:
        by_cls[it[3]].append((it, r))
    sheets = []
    for start in range(0, len(classes), rows_per_sheet):
        chunk = classes[start : start + rows_per_sheet]
        cell = 140
        sheet = Image.new("RGB", (cell * per_row + 70, cell * len(chunk)), "white")
        d = ImageDraw.Draw(sheet)
        for ri, c in enumerate(chunk):
            d.text((4, ri * cell + cell // 2), label_fn(c), fill="black")
            seen, picks = set(), []
            for it, r in by_cls[c]:
                if it[2] not in seen or tag == "ku":
                    seen.add(it[2])
                    picks.append((it, r))
                if len(picks) == per_row:
                    break
            for ci, (it, r) in enumerate(picks):
                im = Image.open(it[0]).convert("RGB")
                pts = np.asarray(r[2]).reshape(21, 3)
                xs, ys = pts[:, 0] * im.width, pts[:, 1] * im.height
                cx, cy = xs.mean(), ys.mean()
                half = max(xs.max() - xs.min(), ys.max() - ys.min()) * 0.75 + 10
                crop = im.crop((int(cx - half), int(cy - half), int(cx + half), int(cy + half))).resize((cell - 6, cell - 6))
                sheet.paste(crop, (70 + ci * cell, ri * cell + 3))
        name = f"sheet_{tag}_{start // rows_per_sheet}.png"
        sheet.save(OUT / name)
        sheets.append(name)
    log("contact sheets:", sheets)


# ---------------------------------------------------------------- main
def main():
    urllib.request.urlretrieve(MODEL_URL, MODEL_PATH)
    log("model bytes:", MODEL_PATH.stat().st_size)

    items = discover_bdsl47()
    kept, total = extract(items, "BdSL47")
    ku_items = discover_ku()
    ku_kept, ku_total = extract(ku_items, "KU-BdSL") if ku_items else ([], 0)

    # Raw extraction archive (reproducibility / further experiments)
    np.savez_compressed(
        OUT / "bdsl47_landmarks.npz",
        lm=np.array([r[2] for _, r in kept], np.float32),
        wh=np.array([[r[3], r[4]] for _, r in kept], np.int32),
        handed=np.array([r[0] for _, r in kept]),
        hscore=np.array([r[1] for _, r in kept], np.float32),
        signer=np.array([it[2] for it, _ in kept]),
        cls=np.array([it[3] for it, _ in kept], np.int32),
        path=np.array([os.path.relpath(it[0], "/kaggle/input") for it, _ in kept]),
    )

    global DEV
    DEV = "cuda" if torch.cuda.is_available() else "cpu"
    log("torch device:", DEV, torch.cuda.get_device_name(0) if DEV == "cuda" else "")
    cents = np.stack([centred(r[2], r[3], r[4], r[0], r[1]) for _, r in kept])
    metrics = {"extraction": {"bdsl47_total": total, "bdsl47_detected": len(kept),
                              "ku_total": ku_total, "ku_detected": len(ku_kept),
                              "handedness": dict(Counter(r[0] for _, r in kept)),
                              "mirrored_after_policy": int(sum(effective_handed(r[0], r[1]) == "Left" for _, r in kept))},
               "versions": {"mediapipe": mp.__version__, "torch": torch.__version__, "python": sys.version.split()[0]},
               "device": DEV}

    golden = []
    templates = {}
    demo = {}
    for subset, lo, n_out in (("letters", 0, 37), ("digits", N_DIGIT_OFFSET, 10)):
        idx = [i for i, (it, _) in enumerate(kept) if lo <= it[3] < lo + n_out]
        c = cents[idx]
        y = np.array([kept[i][0][3] - lo for i in idx])
        g = [kept[i][0][2] for i in idx]
        log(f"{subset}: {len(idx)} samples, {len(set(g))} signers")
        metrics[subset] = loso(c, y, g, n_out, subset)
        metrics[subset]["n_samples"] = len(idx)
        metrics[subset]["n_signers"] = len(set(g))

        rng = np.random.default_rng(SEED)
        x, yy = build_xy(c, y, rng, n_aug=3)
        model, mu, sd = train_mlp(x, yy, n_out)
        name = f"bdsl-{subset}"
        export_model(model, mu, sd, name, [f"sign{lo + k:02d}" for k in range(n_out)])

        # coach templates: per-class median canonical skeleton + joint-angle stats
        for k in range(n_out):
            cs = c[y == k]
            ang = angles_batch(palm_frame(cs)[0])
            templates[f"sign{lo + k:02d}"] = {
                "landmarks": np.round(np.median(np.stack([display_canonical(cc) for cc in cs]), 0), 4).tolist(),
                "angleMedian": np.round(np.median(ang, 0), 4).tolist(),
                "angleStd": np.round(ang.std(0) + 0.02, 4).tolist(),
            }
            # demo replay: 3 raw samples from different signers
            picks, seen = [], set()
            for i in idx:
                it, r = kept[i]
                if it[3] == lo + k and it[2] not in seen:
                    seen.add(it[2])
                    picks.append({"lm": np.round(r[2], 5).tolist(), "w": r[3], "h": r[4],
                                  "handed": r[0], "score": round(float(r[1]), 4)})
                if len(picks) == 3:
                    break
            demo[f"sign{lo + k:02d}"] = picks

        # golden parity vectors for the TypeScript port
        for i in random.sample(idx, 12):
            it, r = kept[i]
            f = features_batch(cents[i][None])[0].astype(np.float32)
            logits, probs = predict(model, mu, sd, f[None, :])
            golden.append({"model": name, "lm": r[2], "w": r[3], "h": r[4], "handed": r[0], "score": float(r[1]),
                           "features": f.tolist(), "logits": logits[0].tolist()})

    (OUT / "templates.json").write_text(json.dumps(templates))
    (OUT / "demo.json").write_text(json.dumps(demo))
    (OUT / "golden.json").write_text(json.dumps(golden))
    metrics["elapsed_s"] = round(time.time() - T0, 1)
    (OUT / "metrics.json").write_text(json.dumps(metrics, indent=1))

    letters = list(range(37))
    contact_sheets(kept, "bdsl47", lambda c: f"S{c:02d}", letters)
    if ku_kept:
        contact_sheets(ku_kept, "ku", lambda c: str(c), sorted({it[3] for it, _ in ku_kept}))
    log("DONE", json.dumps({k: metrics[k]["pooled"] for k in ("letters", "digits")}))


if __name__ == "__main__":
    main()
