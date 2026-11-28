import { useCallback, useRef, useState } from "react";
import { useApp } from "../app/AppContext";
import { CameraStage } from "../components/CameraStage";
import { ConfidenceRing } from "../components/ConfidenceRing";
import { usePageTitle } from "../components/Layout";
import { type ModelName, modelSigns, type Sign } from "../data/signs";
import { useRecognizer } from "../hooks/useRecognizer";
import type { HandFrame } from "../ml/handTracker";
import { SignStabilizer } from "../ml/stability";

export function SpellPage() {
  const { t, announce } = useApp();
  usePageTitle(t.spell.title);
  const [model, setModel] = useState<ModelName>("bdsl-letters");
  const [text, setText] = useState("");
  const [last, setLast] = useState<Sign | null>(null);
  const [view, setView] = useState({ conf: 0, progress: 0, top: -1 });
  const [copied, setCopied] = useState(false);
  const signs = modelSigns(model);
  const { classify } = useRecognizer(model);
  const stab = useRef(new SignStabilizer({ threshold: 0.65, holdMs: 800 }));

  const onFrame = useCallback(
    (hand: HandFrame | null, w: number, h: number) => {
      const r = classify(hand, w, h);
      const s = stab.current.update(r?.probs ?? null, performance.now());
      setView({ conf: s.conf, progress: s.progress, top: s.top });
      if (s.confirmed && s.top >= 0) {
        const sign = signs[s.top];
        setText((x) => x + sign.glyphs[0]);
        setLast(sign);
        announce(`${t.spell.added} ${sign.glyphs[0]}`);
      }
    },
    [classify, signs, announce, t],
  );

  const swapLast = (g: string) => setText((x) => [...x].slice(0, -1).join("") + g);
  const leading = view.top >= 0 && view.conf > 0.35 ? signs[view.top] : null;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-4xl font-bold">{t.spell.title}</h1>
        <p className="text-lg text-ink-2">{t.spell.intro}</p>
      </header>

      <fieldset className="flex gap-2">
        <legend className="sr-only">{t.spell.title}</legend>
        {(
          [
            ["bdsl-letters", t.spell.modeLetters],
            ["bdsl-digits", t.spell.modeDigits],
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            type="button"
            aria-pressed={model === m}
            className={`btn ${model === m ? "border-accent bg-surface-2 text-accent-ink" : ""}`}
            onClick={() => {
              setModel(m);
              stab.current.reset();
              setLast(null);
            }}
          >
            {label}
          </button>
        ))}
      </fieldset>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <CameraStage
          onFrame={onFrame}
          demoSigns={signs.slice(0, 6).map((s) => s.id)}
          overlay={
            <div className="flex items-end gap-3">
              {leading && (
                <span
                  lang="bn"
                  className="font-display rounded-2xl bg-surface/90 px-4 py-2 text-5xl text-ink"
                >
                  {leading.glyphs[0]}
                </span>
              )}
              <ConfidenceRing conf={view.conf} progress={view.progress} label={t.coach.match} />
            </div>
          }
        />

        <section className="slate flex flex-col gap-4 p-6" aria-labelledby="out-label">
          <h2 id="out-label" className="kicker">
            {t.spell.output}
          </h2>
          <output
            lang="bn"
            aria-live="polite"
            className="font-display min-h-32 break-words rounded-2xl border border-line bg-surface-2 p-4 text-5xl leading-snug"
          >
            {text || <span className="font-sans text-base text-ink-2">{t.spell.empty}</span>}
          </output>

          {last && last.glyphs.length > 1 && text && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-ink-2">{t.spell.swap}</span>
              {last.glyphs.map((g) => (
                <button
                  key={g}
                  type="button"
                  className="btn min-w-12 px-3 font-display text-xl"
                  lang="bn"
                  onClick={() => swapLast(g)}
                >
                  {g}
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn"
              onClick={() => setText((x) => (x.endsWith(" ") ? x : `${x} `))}
            >
              {t.spell.space}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setText((x) => [...x].slice(0, -1).join(""))}
              disabled={!text}
            >
              {t.spell.del}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setText("");
                setLast(null);
              }}
              disabled={!text}
            >
              {t.spell.clear}
            </button>
            <button
              type="button"
              className="btn btn-primary ml-auto"
              disabled={!text}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(text);
                  setCopied(true);
                  announce(t.spell.copied);
                  setTimeout(() => setCopied(false), 1500);
                } catch {
                  /* clipboard blocked — text is still selectable */
                }
              }}
            >
              {copied ? t.spell.copied : t.spell.copy}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
