// Small JSON assets produced by ml/kaggle/train.py, fetched once and cached.
import { MODEL_VERSION } from "../config";
import type { SignTemplate } from "../ml/coach";
import type { Handed } from "../ml/features";

export interface DemoSample {
  lm: number[];
  w: number;
  h: number;
  handed: Handed;
  score: number;
}

const memo = new Map<string, Promise<unknown>>();
function getJson<T>(url: string): Promise<T> {
  let p = memo.get(url);
  if (!p) {
    p = fetch(url).then((r) => {
      if (!r.ok) throw new Error(`Failed to load ${url}`);
      return r.json();
    });
    p.catch(() => memo.delete(url));
    memo.set(url, p);
  }
  return p as Promise<T>;
}

export const loadTemplates = () =>
  getJson<Record<string, SignTemplate>>(`/models/templates.json?v=${MODEL_VERSION}`);
export const loadDemo = () => getJson<Record<string, DemoSample[]>>(`/models/demo.json?v=${MODEL_VERSION}`);
export const loadMetrics = <T>() => getJson<T>(`/models/metrics.json?v=${MODEL_VERSION}`);
