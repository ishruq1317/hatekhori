// Lazy, self-hosted MediaPipe HandLandmarker (same model file as training). GPU first, CPU fallback.
import type { HandLandmarker as HL } from "@mediapipe/tasks-vision";
import type { Handed } from "./features";

export interface HandFrame {
  lm: number[]; // 63 numbers, normalised x/y/z
  handed: Handed;
  score: number;
}

let instance: Promise<HL> | null = null;

async function fetchWithProgress(url: string, onProgress?: (p: number) => void): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Failed to download ${url}`);
  const total = Number(res.headers.get("content-length")) || 7_819_105;
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    onProgress?.(Math.min(0.99, got / total));
  }
  const out = new Uint8Array(got);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  onProgress?.(1);
  return out;
}

export function getHandLandmarker(onProgress?: (p: number) => void): Promise<HL> {
  if (!instance) {
    instance = (async () => {
      const [{ FilesetResolver, HandLandmarker }, model] = await Promise.all([
        import("@mediapipe/tasks-vision"),
        fetchWithProgress("/models/hand_landmarker.task", onProgress),
      ]);
      const fileset = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
      const make = (delegate: "GPU" | "CPU") =>
        HandLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetBuffer: model, delegate },
          runningMode: "VIDEO",
          numHands: 1,
          minHandDetectionConfidence: 0.5,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
      try {
        return await make("GPU");
      } catch {
        return await make("CPU");
      }
    })();
    instance.catch(() => {
      instance = null; // allow a retry
    });
  }
  return instance;
}

export function detect(hl: HL, video: HTMLVideoElement, ts: number): HandFrame | null {
  const r = hl.detectForVideo(video, ts);
  const lm = r.landmarks[0];
  const cat = r.handedness[0]?.[0];
  if (!lm || !cat) return null;
  return {
    lm: lm.flatMap((p) => [p.x, p.y, p.z]),
    handed: cat.categoryName === "Left" ? "Left" : "Right",
    score: cat.score,
  };
}
