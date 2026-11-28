import { useCallback, useEffect, useState } from "react";
import type { ModelName } from "../data/signs";
import { canonical, featuresFromCanonical, jointAngles } from "../ml/features";
import type { HandFrame } from "../ml/handTracker";
import { loadMlp, type Mlp } from "../ml/mlp";

export interface Recognition {
  probs: Float32Array;
  angles: number[];
}

/** Loads one BdSL model and turns hand frames into class probabilities + joint angles. */
export function useRecognizer(model: ModelName) {
  const [mlp, setMlp] = useState<Mlp | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    setMlp(null);
    loadMlp(model)
      .then((m) => alive && setMlp(m))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [model]);

  const classify = useCallback(
    (hand: HandFrame | null, w: number, h: number): Recognition | null => {
      if (!mlp || !hand) return null;
      const c = canonical(hand.lm, w, h, hand.handed);
      return { probs: mlp.probs(featuresFromCanonical(c)), angles: jointAngles(c) };
    },
    [mlp],
  );

  return { ready: !!mlp, error, classify };
}
