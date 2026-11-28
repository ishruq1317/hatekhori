import { useEffect, useId, useMemo, useState } from "react";
import { useApp } from "../app/AppContext";
import { HandSkeleton } from "../components/HandSkeleton";
import { IconPause, IconPlay } from "../components/Icons";
import { usePageTitle } from "../components/Layout";
import { useTemplates } from "../components/SignBits";
import { type TokenNote, textToSigns } from "../lib/bangla";

const EXAMPLES = ["হাতেখড়ি", "মা", "বাবা", "আমার নাম রফিক", "ঢাকা ১২০৫"];
const SPEEDS = { slow: 1800, normal: 1100, fast: 650 } as const;
const NOTE_MARK: Record<TokenNote, string> = { vowel: "◌", conjunct: "্", unsupported: "✕", shared: "≈" };

export function TypePage() {
  const { t } = useApp();
  usePageTitle(t.type.title);
  const templates = useTemplates();
  const inputId = useId();
  const [text, setText] = useState("হাতেখড়ি");
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<keyof typeof SPEEDS>("normal");
  const tokens = useMemo(() => textToSigns(text), [text]);
  const signable = tokens.map((tk, i) => ({ tk, i })).filter(({ tk }) => tk.sign);
  const [cursor, setCursor] = useState(0);
  const active = signable.length ? signable[Math.min(cursor, signable.length - 1)] : null;

  // biome-ignore lint/correctness/useExhaustiveDependencies: restart playback whenever the text changes
  useEffect(() => setCursor(0), [text]);
  useEffect(() => {
    if (!playing || !signable.length) return;
    const id = setInterval(() => setCursor((c) => (c + 1) % signable.length), SPEEDS[speed]);
    return () => clearInterval(id);
  }, [playing, speed, signable.length]);

  const activeTpl = active?.tk.sign ? templates?.[active.tk.sign.id] : undefined;
  const usedNotes = [...new Set(tokens.flatMap((tk) => tk.notes))];

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-4xl font-bold">{t.type.title}</h1>
        <p className="text-lg text-ink-2">{t.type.intro}</p>
      </header>

      <div className="slate flex flex-col gap-3 p-5">
        <label htmlFor={inputId} className="font-semibold">
          {t.type.label}
        </label>
        <input
          id={inputId}
          lang="bn"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t.type.placeholder}
          className="font-display w-full rounded-2xl border-2 border-line bg-surface-2 px-4 py-3 text-3xl outline-none focus:border-accent"
          autoComplete="off"
          spellCheck={false}
        />
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-ink-2">{t.type.examples}:</span>
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              lang="bn"
              className="chip cursor-pointer text-base hover:border-accent"
              onClick={() => setText(ex)}
            >
              {ex}
            </button>
          ))}
        </div>
      </div>

      {!signable.length ? (
        <p className="slate p-8 text-center text-ink-2">{t.type.empty}</p>
      ) : (
        <>
          <section
            className="slate grid items-center gap-6 p-6 md:grid-cols-[auto_1fr]"
            aria-label={t.type.nowShowing}
          >
            <div className="flex flex-col items-center gap-2">
              {activeTpl && active?.tk.sign && (
                <HandSkeleton
                  key={`${active.i}-${active.tk.sign.id}`}
                  points={activeTpl.landmarks}
                  label={`${t.type.signOf} ${active.tk.sign.glyphs[0]}`}
                  size={240}
                  animate
                />
              )}
            </div>
            <div className="flex flex-col gap-4">
              <p className="text-ink-2" aria-live={playing ? "off" : "polite"}>
                {t.type.nowShowing}:{" "}
                <span lang="bn" className="font-display text-6xl text-ink align-middle">
                  {active?.tk.text}
                </span>
                {active?.tk.sign && active.tk.sign.glyphs[0] !== active.tk.text && (
                  <span lang="bn" className="font-display ml-3 text-3xl text-accent-ink align-middle">
                    → {active.tk.sign.glyphs[0]}
                  </span>
                )}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setPlaying((p) => !p)}
                  aria-pressed={playing}
                >
                  {playing ? <IconPause /> : <IconPlay />} {playing ? t.type.pause : t.type.play}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setCursor((c) => Math.max(0, c - 1))}
                  aria-label="Previous"
                >
                  ←
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setCursor((c) => (c + 1) % signable.length)}
                  aria-label="Next"
                >
                  →
                </button>
                <fieldset className="ml-auto flex items-center gap-1">
                  <legend className="sr-only">{t.type.speed}</legend>
                  <span className="mr-1 text-sm text-ink-2" aria-hidden="true">
                    {t.type.speed}
                  </span>
                  {(Object.keys(SPEEDS) as (keyof typeof SPEEDS)[]).map((s) => (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={speed === s}
                      className={`btn px-3 text-sm ${speed === s ? "border-accent text-accent-ink" : ""}`}
                      onClick={() => setSpeed(s)}
                    >
                      {t.type[s]}
                    </button>
                  ))}
                </fieldset>
              </div>
            </div>
          </section>

          <ol className="flex flex-wrap gap-3" aria-label={t.type.title}>
            {tokens.map((tk, i) =>
              tk.space ? (
                // biome-ignore lint/suspicious/noArrayIndexKey: tokens are positional
                <li key={i} className="w-4" aria-hidden="true" />
              ) : (
                // biome-ignore lint/suspicious/noArrayIndexKey: tokens are positional
                <li key={i}>
                  <button
                    type="button"
                    disabled={!tk.sign}
                    onClick={() => setCursor(signable.findIndex((s) => s.i === i))}
                    className={`relative flex w-24 flex-col items-center gap-1 rounded-2xl border-2 p-2 ${
                      active?.i === i ? "border-accent bg-surface-2" : "border-line bg-surface"
                    } ${tk.sign ? "" : "opacity-70"}`}
                    aria-label={`${tk.text}${tk.sign ? ` → ${t.type.signOf} ${tk.sign.glyphs[0]}` : ` — ${t.type.notes.unsupported}`}${tk.notes
                      .filter((n) => n !== "unsupported")
                      .map((n) => `; ${t.type.notes[n]}`)
                      .join("")}`}
                  >
                    <span lang="bn" className="font-display text-2xl">
                      {tk.text}
                    </span>
                    {tk.sign && templates?.[tk.sign.id] ? (
                      <HandSkeleton points={templates[tk.sign.id].landmarks} label="" size={64} />
                    ) : (
                      <span className="grid size-16 place-items-center text-2xl text-warn" aria-hidden="true">
                        ✕
                      </span>
                    )}
                    {tk.notes.length > 0 && (
                      <span
                        className="absolute right-1.5 top-1 text-xs font-bold text-accent-ink"
                        aria-hidden="true"
                      >
                        {tk.notes.map((n) => NOTE_MARK[n]).join("")}
                      </span>
                    )}
                  </button>
                </li>
              ),
            )}
          </ol>

          {usedNotes.length > 0 && (
            <section aria-labelledby="legend" className="flex flex-col gap-2">
              <h2 id="legend" className="kicker">
                {t.type.legend}
              </h2>
              <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-ink-2">
                {usedNotes.map((n) => (
                  <li key={n}>
                    <span className="mr-1.5 font-bold text-accent-ink" aria-hidden="true">
                      {NOTE_MARK[n]}
                    </span>
                    {t.type.notes[n]}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
