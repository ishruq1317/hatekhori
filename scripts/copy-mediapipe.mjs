// Self-host the MediaPipe WASM runtime (no third-party CDN at runtime → works offline and behind firewalls).
import { copyFileSync, mkdirSync } from "node:fs";

const src = "node_modules/@mediapipe/tasks-vision/wasm";
const dst = "public/mediapipe/wasm";
mkdirSync(dst, { recursive: true });
for (const f of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"])
  copyFileSync(`${src}/${f}`, `${dst}/${f}`);
console.log(`copied MediaPipe wasm → ${dst}`);
