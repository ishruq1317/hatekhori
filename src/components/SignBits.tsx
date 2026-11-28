// Small shared pieces for showing a sign.
import { useEffect, useState } from "react";
import { useApp } from "../app/AppContext";
import { loadTemplates } from "../data/assets";
import type { Sign } from "../data/signs";
import { type CardState, MASTERED_BOX } from "../lib/srs";
import type { SignTemplate } from "../ml/coach";

export function useTemplates() {
  const [templates, setTemplates] = useState<Record<string, SignTemplate> | null>(null);
  useEffect(() => {
    let alive = true;
    loadTemplates()
      .then((x) => alive && setTemplates(x))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return templates;
}

export type Mastery = "new" | "learning" | "mastered";
export const masteryOf = (c: CardState | undefined): Mastery =>
  !c || c.box === 0 ? "new" : c.box >= MASTERED_BOX ? "mastered" : "learning";

export function MasteryChip({ card }: { card: CardState | undefined }) {
  const { t } = useApp();
  const m = masteryOf(card);
  const style =
    m === "mastered"
      ? "border-ok text-ok"
      : m === "learning"
        ? "border-accent-ink text-accent-ink"
        : "border-line text-ink-2";
  return <span className={`chip ${style}`}>{t.learn.state[m]}</span>;
}

/** Big Bangla glyph(s) for a sign, with screen-reader-friendly language tagging. */
export function SignGlyph({ sign, className = "" }: { sign: Sign; className?: string }) {
  return (
    <span lang="bn" className={`font-display leading-none ${className}`}>
      {sign.glyphs[0]}
    </span>
  );
}
