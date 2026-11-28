"""Leave-one-signer-out ablation study on the extracted BdSL47 landmarks (runs locally on CPU).

Usage:  python ml/experiments/ablate.py <variant> [<variant> ...]
Reads ml/output/bdsl47_landmarks.npz (produced by ml/kaggle/train.py) and reports pooled
accuracy / macro-F1 / top-3 for the letter signs, one line per variant.
"""

import os
import sys
import time

import numpy as np
import torch
import torch.nn as nn
from sklearn.metrics import accuracy_score, f1_score

torch.set_num_threads(int(os.environ.get("THREADS", "12")))
FAST = os.environ.get("FAST") == "1"  # screening mode: fewer epochs / augment copies
SEED = 1317
CHAINS = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [0, 9, 10, 11, 12], [0, 13, 14, 15, 16], [0, 17, 18, 19, 20]]
TIPS = [4, 8, 12, 16, 20]
TIP_PAIRS = [(a, b) for i, a in enumerate(TIPS) for b in TIPS[i + 1 :]]
BONES = [(a, b) for ch in CHAINS for a, b in zip(ch[:-1], ch[1:])]  # 20 bones

# ------------------------------------------------------------------ data
d = np.load("ml/output/bdsl47_landmarks.npz")
LM, WH, HAND, HSCORE, SIGNER, CLS = (d[k] for k in ["lm", "wh", "handed", "hscore", "signer", "cls"])


def to_pixels(lm, wh):
    p = lm.reshape(-1, 21, 3).astype(np.float64).copy()
    p[:, :, 0] *= wh[:, None, 0]
    p[:, :, 1] *= wh[:, None, 1]
    p[:, :, 2] *= wh[:, None, 0]
    return p


# ------------------------------------------------------------------ handedness policies
def mirror_mask(policy):
    left = HAND == "Left"
    if policy == "trust":
        return left
    if policy == "never":
        return np.zeros_like(left)
    if policy == "confident":
        return left & (HSCORE >= 0.9)
    raise ValueError(policy)


# ------------------------------------------------------------------ features
def v0(p):
    """Original pipeline: wrist origin, 2-D palm scale, raw coords + angles + tip distances."""
    c = p - p[:, :1]
    c = c / np.maximum(np.linalg.norm(c[:, 9, :2], axis=1), 1e-6)[:, None, None]
    return np.concatenate([c.reshape(len(c), -1), angles(c), tipdist(c)], 1)


def angles(c):
    out = []
    for ch in CHAINS:
        for j in range(1, 4):
            v1 = c[:, ch[j - 1]] - c[:, ch[j]]
            v2 = c[:, ch[j + 1]] - c[:, ch[j]]
            cos = (v1 * v2).sum(1) / np.maximum(np.linalg.norm(v1, axis=1) * np.linalg.norm(v2, axis=1), 1e-9)
            out.append(np.arccos(np.clip(cos, -1, 1)) / np.pi)
    return np.stack(out, 1)


def tipdist(c):
    return np.stack([np.linalg.norm(c[:, a] - c[:, b], axis=1) for a, b in TIP_PAIRS], 1)


def palm_frame(p):
    """Rotation-invariant hand: express points in a frame built from the palm itself."""
    c = p - p[:, :1]
    scale = (np.linalg.norm(c[:, 5], axis=1) + np.linalg.norm(c[:, 9], axis=1) + np.linalg.norm(c[:, 17], axis=1)) / 3
    c = c / np.maximum(scale, 1e-6)[:, None, None]
    y = c[:, 9] / np.maximum(np.linalg.norm(c[:, 9], axis=1, keepdims=True), 1e-9)  # wrist -> middle knuckle
    x = c[:, 17] - c[:, 5]
    x = x - (x * y).sum(1, keepdims=True) * y
    x = x / np.maximum(np.linalg.norm(x, axis=1, keepdims=True), 1e-9)  # across the palm
    z = np.cross(x, y)  # palm normal
    R = np.stack([x, y, z], 1)  # rows = axes
    local = np.einsum("nij,nkj->nki", R, c)
    return c, local, R


def v_palm(p, extra=True):
    c, local, R = palm_frame(p)
    feats = [local.reshape(len(p), -1), R.reshape(len(p), -1), angles(local)]
    if extra:
        bones = np.stack([local[:, b] - local[:, a] for a, b in BONES], 1)
        bones = bones / np.maximum(np.linalg.norm(bones, axis=2, keepdims=True), 1e-9)
        thumb = np.stack([np.linalg.norm(local[:, 4] - local[:, k], axis=1) for k in range(5, 21)], 1)
        palm_c = local[:, [0, 5, 9, 13, 17]].mean(1)
        curl = np.stack([np.linalg.norm(local[:, t] - palm_c, axis=1) for t in TIPS], 1)
        feats += [bones.reshape(len(p), -1), thumb, curl, tipdist(local)]
    return np.concatenate(feats, 1)


def no_z(fn):
    return lambda p: fn(np.concatenate([p[:, :, :2], np.zeros_like(p[:, :, :1])], 2))


FEATS = {"v0": v0, "v0noz": no_z(v0), "palm+noz": no_z(v_palm), "palm": lambda p: v_palm(p, extra=False), "palm+": v_palm}


# ------------------------------------------------------------------ augmentation
def rot(ax, deg):
    t = np.deg2rad(deg)
    c, s = np.cos(t), np.sin(t)
    m = {"x": [[1, 0, 0], [0, c, -s], [0, s, c]], "y": [[c, 0, s], [0, 1, 0], [-s, 0, c]], "z": [[c, -s, 0], [s, c, 0], [0, 0, 1]]}
    return np.array(m[ax])


def augment(p, rng, mode):
    """p: (n,21,3) pixel-space hands. Returns a perturbed copy."""
    q = p - p[:, :1]
    n = len(q)
    if mode in ("2d", "3d", "3d+bone"):
        for i in range(n):
            R = rot("z", rng.uniform(-20, 20))
            if mode != "2d":
                R = R @ rot("x", rng.uniform(-20, 20)) @ rot("y", rng.uniform(-20, 20))
            q[i] = q[i] @ R.T
    if mode == "3d+bone":  # different hand proportions: scale each finger's bones
        for ch in CHAINS:
            f = rng.uniform(0.85, 1.15, size=(n, 1))
            old_prev = q[:, ch[0]].copy()
            new_prev = old_prev.copy()
            for k in ch[1:]:  # rebuild the finger joint by joint with every bone scaled by f
                seg = q[:, k] - old_prev
                old_prev = q[:, k].copy()
                new_prev = new_prev + seg * f
                q[:, k] = new_prev
    scale = np.linalg.norm(q[:, 9], axis=1).mean()
    return q + rng.normal(0, 0.02 * scale, q.shape)


# ------------------------------------------------------------------ model
class MLP(nn.Module):
    def __init__(self, d, c, h=(256, 128), p=0.3):
        super().__init__()
        layers, prev = [], d
        for w in h:
            layers += [nn.Linear(prev, w), nn.ReLU(), nn.Dropout(p)]
            prev = w
        self.net = nn.Sequential(*layers, nn.Linear(prev, c))

    def forward(self, x):
        return self.net(x)


def train_mlp(x, y, c, epochs=40, h=(256, 128), seed=SEED):
    mu, sd = x.mean(0), x.std(0) + 1e-6
    xt, yt = torch.tensor((x - mu) / sd, dtype=torch.float32), torch.tensor(y, dtype=torch.long)
    torch.manual_seed(seed)
    m = MLP(x.shape[1], c, h)
    opt = torch.optim.AdamW(m.parameters(), 1e-3, weight_decay=1e-4)
    sch = torch.optim.lr_scheduler.CosineAnnealingLR(opt, epochs)
    lossf = nn.CrossEntropyLoss(label_smoothing=0.05)
    for _ in range(epochs):
        m.train()
        perm = torch.randperm(len(xt))
        bs = 1024 if FAST else 512
        for i in range(0, len(xt), bs):
            b = perm[i : i + bs]
            opt.zero_grad()
            lossf(m(xt[b]), yt[b]).backward()
            opt.step()
        sch.step()
    m.eval()
    return lambda z: torch.softmax(m(torch.tensor((z - mu) / sd, dtype=torch.float32)), 1).detach().numpy()


# ------------------------------------------------------------------ experiment
def run(name, feat="v0", hand="trust", aug="2d", n_aug=3, epochs=40, h=(256, 128), seeds=1, subset="letters"):
    t0 = time.time()
    lo, n_cls = (0, 37) if subset == "letters" else (37, 10)
    sel = (CLS >= lo) & (CLS < lo + n_cls)
    p = to_pixels(LM[sel], WH[sel])
    mm = mirror_mask(hand)[sel]
    p[mm, :, 0] *= -1
    y = CLS[sel] - lo
    g = SIGNER[sel]
    f = FEATS[feat]
    if FAST:
        n_aug, epochs = min(n_aug, 1), min(epochs, 20)
    rng = np.random.default_rng(SEED)
    ys, ps = [], []
    for s in sorted(set(g)):
        tr, te = g != s, g == s
        xs, yy = [f(p[tr])], [y[tr]]
        for _ in range(n_aug):
            xs.append(f(augment(p[tr], rng, aug)))
            yy.append(y[tr])
        x, yy = np.concatenate(xs), np.concatenate(yy)
        prob = np.mean([train_mlp(x, yy, n_cls, epochs, h, SEED + k)(f(p[te])) for k in range(seeds)], 0)
        ys.append(y[te])
        ps.append(prob)
    yt, pr = np.concatenate(ys), np.concatenate(ps)
    pred = pr.argmax(1)
    top3 = np.mean([a in np.argsort(-b)[:3] for a, b in zip(yt, pr)])
    print(f"{name:28s} acc {accuracy_score(yt, pred)*100:5.1f}  F1 {f1_score(yt, pred, average='macro')*100:5.1f}  "
          f"top3 {top3*100:5.1f}  ({time.time()-t0:4.0f}s)", flush=True)
    return yt, pr


VARIANTS = {
    "base": dict(),
    "hand-never": dict(hand="never"),
    "hand-confident": dict(hand="confident"),
    "palm": dict(feat="palm", hand="confident"),
    "palm+": dict(feat="palm+", hand="confident"),
    "palm+3d": dict(feat="palm+", hand="confident", aug="3d"),
    "palm+3dbone": dict(feat="palm+", hand="confident", aug="3d+bone"),
    "v0noz": dict(feat="v0noz", hand="confident"),
    "palm+3d-x3": dict(feat="palm+", hand="confident", aug="3d", seeds=3),
    "palm+3d-wide": dict(feat="palm+", hand="confident", aug="3d", h=(512, 256)),
    "palm+3dbone-x3": dict(feat="palm+", hand="confident", aug="3d+bone", seeds=3),
    "palm+3dbone-big": dict(feat="palm+", hand="confident", aug="3d+bone", h=(512, 256), epochs=60, n_aug=5),
}

if __name__ == "__main__":
    for v in sys.argv[1:]:
        run(v, **VARIANTS[v])
