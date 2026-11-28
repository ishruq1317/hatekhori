import { useCallback, useEffect, useState } from "react";
import type { ModelName } from "../data/signs";
import { centred, featuresFromFrame, jointAngles, palmFrame } from "../ml/features";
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
      const frame = palmFrame(centred(hand.lm, w, h, hand.handed, hand.score));
      return { probs: mlp.probs(featuresFromFrame(frame)), angles: jointAngles(frame.local) };
    },
    [mlp],
  );

  return { ready: !!mlp, error, classify };
}
