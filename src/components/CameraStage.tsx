import type { HandLandmarker } from "@mediapipe/tasks-vision";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { useApp } from "../app/AppContext";
import { type DemoSample, loadDemo } from "../data/assets";
import { FINGERS, type Finger } from "../ml/coach";
import { CHAINS } from "../ml/features";
import { detect, getHandLandmarker, type HandFrame } from "../ml/handTracker";
import { IconCamera, IconHand, IconLock } from "./Icons";

type Status =
  | "idle"
  | "starting"
  | "loading"
  | "ready"
  | "denied"
  | "notfound"
  | "inapp"
  | "insecure"
  | "error";

interface Props {
  /** Called ~20×/s with the current hand (or null). */
  onFrame: (hand: HandFrame | null, w: number, h: number) => void;
  /** Fingers to draw in the correction colour. */
  highlight?: Finger[];
  /** Sign ids whose dataset samples drive demo mode. */
  demoSigns: string[];
  /** Rendered over the video (e.g. the confidence ring). */
  overlay?: ReactNode;
  /** Start immediately in demo mode / camera mode. */
  initialMode?: "camera" | "demo";
  autoStart?: boolean;
}

const IN_APP_UA = /FBAN|FBAV|FB_IAB|Instagram|Line\/|Messenger|MicroMessenger|TikTok|Snapchat/i;
const FRAME_MS = 45;

export function CameraStage({ onFrame, highlight = [], demoSigns, overlay, initialMode, autoStart }: Props) {
  const { t } = useApp();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [mode, setMode] = useState<"camera" | "demo">(initialMode ?? "camera");
  const [progress, setProgress] = useState(0);
  const onFrameRef = useRef(onFrame);
  onFrameRef.current = onFrame;
  const highlightRef = useRef(highlight);
  highlightRef.current = highlight;
  const demoSignsKey = demoSigns.join(",");

  const stopCamera = useCallback(() => {
    for (const tr of streamRef.current?.getTracks() ?? []) tr.stop();
    streamRef.current = null;
  }, []);

  const startCamera = useCallback(async () => {
    setMode("camera");
    if (IN_APP_UA.test(navigator.userAgent)) return setStatus("inapp");
    if (!window.isSecureContext) return setStatus("insecure");
    if (!navigator.mediaDevices?.getUserMedia) return setStatus("notfound");
    setStatus("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 960 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      const v = videoRef.current;
      if (v) {
        v.srcObject = stream;
        await v.play().catch(() => {});
      }
      setStatus("loading");
      await getHandLandmarker(setProgress);
      setStatus("ready");
    } catch (e) {
      stopCamera();
      const name = (e as DOMException)?.name;
      setStatus(
        name === "NotAllowedError" || name === "SecurityError"
          ? "denied"
          : name === "NotFoundError" || name === "OverconstrainedError"
            ? "notfound"
            : "error",
      );
    }
  }, [stopCamera]);

  // Auto-start when asked to, or when the camera permission was already granted earlier.
  useEffect(() => {
    if (mode !== "camera" || status !== "idle") return;
    let cancelled = false;
    (async () => {
      let granted = !!autoStart;
      try {
        const p = await navigator.permissions?.query({ name: "camera" as PermissionName });
        granted ||= p?.state === "granted";
      } catch {
        /* Permissions API unsupported (e.g. older Safari) */
      }
      if (granted && !cancelled) startCamera();
    })();
    return () => {
      cancelled = true;
    };
  }, [autoStart, mode, status, startCamera]);

  useEffect(() => stopCamera, [stopCamera]);

  // Camera loop: detect → callback → draw overlay.
  useEffect(() => {
    if (mode !== "camera" || status !== "ready") return;
    let raf = 0;
    let last = 0;
    let hl: HandLandmarker | null = null;
    let alive = true;
    getHandLandmarker().then((x) => {
      hl = x;
    });
    const tick = () => {
      if (!alive) return;
      raf = requestAnimationFrame(tick);
      const v = videoRef.current;
      const now = performance.now();
      if (!hl || !v || v.readyState < 2 || now - last < FRAME_MS) return;
      last = now;
      let hand: HandFrame | null = null;
      try {
        hand = detect(hl, v, now);
      } catch {
        return;
      }
      onFrameRef.current(hand, v.videoWidth, v.videoHeight);
      draw(canvasRef.current, hand?.lm ?? null, v.videoWidth, v.videoHeight, highlightRef.current);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [mode, status]);

  // Demo loop: replay real dataset landmarks through the same pipeline.
  useEffect(() => {
    if (mode !== "demo") return;
    stopCamera();
    let alive = true;
    let timer = 0;
    loadDemo()
      .then((demo) => {
        const ids = demoSignsKey.split(",").filter((id) => demo[id]?.length);
        const seq: DemoSample[] = ids.flatMap((id) => demo[id].slice(0, 2));
        let i = 0;
        let started = performance.now();
        const step = () => {
          if (!alive || !seq.length) return;
          if (performance.now() - started > 2200) {
            i = (i + 1) % seq.length;
            started = performance.now();
          }
          const s = seq[i];
          const hand: HandFrame = { lm: s.lm, handed: s.handed, score: 1 };
          onFrameRef.current(hand, s.w, s.h);
          draw(canvasRef.current, s.lm, s.w, s.h, highlightRef.current);
          timer = window.setTimeout(step, 80);
        };
        step();
      })
      .catch(() => setStatus("error"));
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [mode, demoSignsKey, stopCamera]);

  const message: Record<Status, string | null> = {
    idle: null,
    starting: t.camera.starting,
    loading: `${t.camera.loading} ${Math.round(progress * 100)}%`,
    ready: null,
    denied: t.camera.denied,
    notfound: t.camera.notFound,
    inapp: t.camera.inApp,
    insecure: t.camera.insecure,
    error: t.camera.error,
  };
  const failed = ["denied", "notfound", "inapp", "insecure", "error"].includes(status);
  const showVideo =
    mode === "camera" && (status === "ready" || status === "loading" || status === "starting");

  return (
    <div className="slate relative overflow-hidden p-0">
      <div className="relative aspect-[4/3] w-full bg-[color-mix(in_oklab,var(--ink)_92%,var(--accent))]">
        <video
          ref={videoRef}
          playsInline
          muted
          aria-label={t.camera.videoLabel}
          className={`absolute inset-0 h-full w-full -scale-x-100 object-cover ${showVideo ? "" : "invisible"}`}
        />
        <canvas
          ref={canvasRef}
          className={`absolute inset-0 h-full w-full -scale-x-100 ${mode === "demo" || status === "ready" ? "" : "invisible"}`}
        />

        {mode === "demo" && (
          <div className="absolute left-3 top-3 flex max-w-[80%] flex-col gap-1">
            <span className="chip w-fit border-accent bg-accent text-on-accent">{t.camera.demoBadge}</span>
            <span className="rounded-lg bg-black/55 px-2 py-1 text-xs text-white">{t.camera.demoNote}</span>
          </div>
        )}
        {mode === "camera" && status === "ready" && (
          <span className="chip absolute left-3 top-3 border-transparent bg-black/55 text-white">
            <IconLock width={14} height={14} /> {t.camera.privacy}
          </span>
        )}

        {overlay && (mode === "demo" || status === "ready") && (
          <div className="absolute bottom-3 right-3">{overlay}</div>
        )}

        {mode === "camera" && status !== "ready" && (
          <div className="absolute inset-0 grid place-items-center p-6 text-center text-white">
            <div className="flex max-w-sm flex-col items-center gap-4">
              {status === "idle" && (
                <>
                  <IconHand width={56} height={56} className="opacity-80" />
                  <button type="button" className="btn btn-primary text-base" onClick={startCamera}>
                    <IconCamera /> {t.camera.start}
                  </button>
                </>
              )}
              {(status === "starting" || status === "loading") && (
                <div role="status" className="flex w-60 flex-col items-center gap-3">
                  <p className="font-semibold">{message[status]}</p>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/20">
                    <div
                      className="h-full rounded-full bg-[var(--accent)] transition-[width]"
                      style={{ width: `${status === "loading" ? Math.max(6, progress * 100) : 6}%` }}
                    />
                  </div>
                </div>
              )}
              {failed && (
                <div role="alert" className="flex flex-col items-center gap-3">
                  <p className="font-semibold leading-snug">{message[status]}</p>
                  {status !== "inapp" && status !== "notfound" && (
                    <button type="button" className="btn" onClick={startCamera}>
                      {t.camera.retry}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-2">
        <p className="text-sm text-ink-2">{t.coach.mirrorNote}</p>
        {mode === "camera" ? (
          <button type="button" className="btn btn-ghost text-sm" onClick={() => setMode("demo")}>
            {t.camera.useDemo}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-ghost text-sm"
            onClick={() => {
              setStatus("idle");
              startCamera();
            }}
          >
            <IconCamera width={18} height={18} /> {t.camera.useCamera}
          </button>
        )}
      </div>
    </div>
  );
}

function draw(canvas: HTMLCanvasElement | null, lm: number[] | null, w: number, h: number, hot: Finger[]) {
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(rect.width * dpr)) {
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!lm) return;
  // Match CSS object-fit: cover so the skeleton sits on the hand.
  const s = Math.max(canvas.width / w, canvas.height / h);
  const ox = (canvas.width - w * s) / 2;
  const oy = (canvas.height - h * s) / 2;
  const pt = (i: number) => [ox + lm[i * 3] * w * s, oy + lm[i * 3 + 1] * h * s] as const;
  const css = getComputedStyle(document.documentElement);
  const chalk = "#f3efe4";
  const warn = css.getPropertyValue("--warn").trim() || "#ff8a65";
  const accent = css.getPropertyValue("--accent").trim() || "#f2b33d";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  CHAINS.forEach((chain, fi) => {
    ctx.beginPath();
    chain.forEach((i, k) => {
      const [x, y] = pt(i);
      k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    const isHot = hot.includes(FINGERS[fi]);
    ctx.strokeStyle = "rgba(0,0,0,0.45)";
    ctx.lineWidth = (isHot ? 9 : 7) * dpr;
    ctx.stroke();
    ctx.strokeStyle = isHot ? warn : chalk;
    ctx.lineWidth = (isHot ? 5.5 : 4) * dpr;
    ctx.stroke();
  });
  for (let i = 0; i < 21; i++) {
    const [x, y] = pt(i);
    ctx.beginPath();
    ctx.arc(x, y, (i % 4 === 0 && i > 0 ? 5 : 3.5) * dpr, 0, Math.PI * 2);
    ctx.fillStyle = i % 4 === 0 && i > 0 ? accent : chalk;
    ctx.fill();
  }
}
