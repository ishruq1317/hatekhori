import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "../app/AppContext";
import { CameraStage } from "../components/CameraStage";
import { ConfidenceRing } from "../components/ConfidenceRing";
import { HandSkeleton } from "../components/HandSkeleton";
import { IconCamera, IconCheck, IconHand } from "../components/Icons";
import { usePageTitle } from "../components/Layout";
import { useTemplates } from "../components/SignBits";
import { DIGIT_SIGNS, LETTER_SIGNS, type Sign } from "../data/signs";
import { useRecognizer } from "../hooks/useRecognizer";
import { queue } from "../lib/srs";
import type { HandFrame } from "../ml/handTracker";
import { SignStabilizer } from "../ml/stability";

type Mode = "sign" | "recognise";
type Scope = "letter" | "digit";
const SESSION = 8;

export function PracticePage() {
  const { t, cards } = useApp();
  usePageTitle(t.practice.title);
  const [mode, setMode] = useState<Mode | null>(null);
  const [scope, setScope] = useState<Scope>("letter");
  const [run, setRun] = useState(0);
  const pool = scope === "letter" ? LETTER_SIGNS : DIGIT_SIGNS;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new queue only when a session (re)starts
  const items = useMemo(
    () =>
      queue(
        pool.map((s) => s.id),
        cards,
        Date.now(),
        SESSION,
      ).flatMap((id) => pool.filter((s) => s.id === id)),
    [mode, scope, run],
  );

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-4xl font-bold">{t.practice.title}</h1>
        <p className="text-lg text-ink-2">{t.practice.intro}</p>
      </header>

      <fieldset className="flex flex-wrap items-center gap-2">
        <legend className="mb-2 text-sm font-semibold text-ink-2">{t.practice.scope}</legend>
        {(["letter", "digit"] as const).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={scope === s}
            className={`btn ${scope === s ? "border-accent bg-surface-2 text-accent-ink" : ""}`}
            onClick={() => setScope(s)}
          >
            {s === "letter" ? t.practice.scopeLetters : t.practice.scopeDigits}
          </button>
        ))}
      </fieldset>

      {!mode ? (
        <div className="grid gap-4 md:grid-cols-2">
          {(
            [
              ["sign", t.practice.modeSign, t.practice.modeSignHint, IconCamera],
              ["recognise", t.practice.modeRecognise, t.practice.modeRecogniseHint, IconHand],
            ] as const
          ).map(([m, title, hint, Icon]) => (
            <button
              key={m}
              type="button"
              className="slate flex items-center gap-4 p-6 text-left transition-colors hover:border-accent"
              onClick={() => setMode(m)}
            >
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-accent text-on-accent">
                <Icon width={28} height={28} />
              </span>
              <span className="flex flex-col gap-1">
                <span className="text-xl font-bold">{title}</span>
                <span className="text-ink-2">{hint}</span>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <Session
          key={`${mode}-${scope}-${run}`}
          mode={mode}
          items={items}
          pool={pool}
          onRestart={() => setRun((r) => r + 1)}
          onExit={() => setMode(null)}
        />
      )}
    </div>
  );
}

function Session({
  mode,
  items,
  pool,
  onRestart,
  onExit,
}: {
  mode: Mode;
  items: Sign[];
  pool: Sign[];
  onRestart: () => void;
  onExit: () => void;
}) {
  const { t, recordReview, announce } = useApp();
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [result, setResult] = useState<null | { ok: boolean }>(null);
  const current = items[i];

  const finish = useCallback(
    (ok: boolean) => {
      if (result || !current) return;
      recordReview(current.id, ok);
      setResult({ ok });
      if (ok) setScore((s) => s + 1);
      announce(ok ? t.practice.right : `${t.practice.wrong} ${current.glyphs[0]}`);
      setTimeout(
        () => {
          setResult(null);
          setI((x) => x + 1);
        },
        ok ? 1100 : 1800,
      );
    },
    [result, current, recordReview, announce, t],
  );

  if (!current) {
    return (
      <section className="slate flex flex-col items-center gap-4 p-10 text-center" aria-live="polite">
        <IconCheck width={48} height={48} className="text-ok" />
        <h2 className="text-3xl font-bold">{t.practice.done}</h2>
        <p className="text-xl">
          {score} / {items.length} {t.practice.score}
        </p>
        <div className="flex gap-2">
          <button type="button" className="btn btn-primary" onClick={onRestart}>
            {t.practice.again}
          </button>
          <button type="button" className="btn" onClick={onExit}>
            ←
          </button>
        </div>
      </section>
    );
  }

  return (
    <section aria-label={`${t.practice.question} ${i + 1} / ${items.length}`} className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <div
          className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={items.length}
          aria-valuenow={i}
          aria-label={t.practice.question}
        >
          <div
            className="h-full bg-accent transition-[width]"
            style={{ width: `${(i / items.length) * 100}%` }}
          />
        </div>
        <span className="text-sm tabular-nums text-ink-2">
          {i + 1} / {items.length}
        </span>
      </div>
      {mode === "sign" ? (
        <SignIt key={current.id} sign={current} result={result} onDone={finish} />
      ) : (
        <RecogniseIt key={current.id} sign={current} pool={pool} result={result} onDone={finish} />
      )}
    </section>
  );
}

function Feedback({ result, sign }: { result: null | { ok: boolean }; sign: Sign }) {
  const { t } = useApp();
  if (!result) return null;
  return (
    <p className={`pop text-xl font-bold ${result.ok ? "text-ok" : "text-warn"}`}>
      {result.ok ? t.practice.right : `${t.practice.wrong} `}
      {!result.ok && (
        <span lang="bn" className="font-display">
          {sign.glyphs[0]}
        </span>
      )}
    </p>
  );
}

function SignIt({
  sign,
  result,
  onDone,
}: {
  sign: Sign;
  result: null | { ok: boolean };
  onDone: (ok: boolean) => void;
}) {
  const { t } = useApp();
  const { classify } = useRecognizer(sign.model);
  const stab = useRef(new SignStabilizer({ threshold: 0.6, holdMs: 900 }));
  const [v, setV] = useState({ conf: 0, progress: 0 });
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  const onFrame = useCallback(
    (hand: HandFrame | null, w: number, h: number) => {
      const r = classify(hand, w, h);
      const s = stab.current.update(r?.probs ?? null, performance.now(), sign.classIndex);
      setV({ conf: s.conf, progress: s.progress });
      if (s.confirmed) doneRef.current(true);
    },
    [classify, sign.classIndex],
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
      <CameraStage
        onFrame={onFrame}
        demoSigns={[sign.id]}
        overlay={
          <ConfidenceRing
            conf={v.conf}
            progress={result?.ok ? 1 : v.progress}
            success={!!result?.ok}
            label={t.coach.match}
          />
        }
      />
      <div className="slate flex flex-col items-center justify-center gap-4 p-8 text-center">
        <h2 className="kicker">{t.practice.signPrompt}</h2>
        <span lang="bn" className="font-display text-9xl leading-none">
          {sign.glyphs[0]}
        </span>
        <span className="text-xl text-ink-2">{sign.roman}</span>
        <div className="min-h-8">
          <Feedback result={result} sign={sign} />
        </div>
        <button type="button" className="btn" disabled={!!result} onClick={() => onDone(false)}>
          {t.practice.skip}
        </button>
      </div>
    </div>
  );
}

function RecogniseIt({
  sign,
  pool,
  result,
  onDone,
}: {
  sign: Sign;
  pool: Sign[];
  result: null | { ok: boolean };
  onDone: (ok: boolean) => void;
}) {
  const { t } = useApp();
  const templates = useTemplates();
  const [picked, setPicked] = useState<string | null>(null);
  const options = useMemo(() => {
    const others = pool
      .filter((s) => s.id !== sign.id)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);
    return [...others, sign].sort(() => Math.random() - 0.5);
  }, [pool, sign]);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);
  const tpl = templates?.[sign.id];

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <figure className="slate flex flex-col items-center justify-center gap-2 p-6">
        <h2 className="kicker">{t.practice.recognisePrompt}</h2>
        {tpl ? (
          <HandSkeleton points={tpl.landmarks} label={t.practice.recognisePrompt} size={260} animate />
        ) : (
          <div className="size-[260px]" />
        )}
      </figure>
      <div className="slate flex flex-col gap-4 p-6">
        <p id="choose" className="font-semibold text-ink-2">
          {t.practice.choose}
        </p>
        <fieldset aria-labelledby="choose" className="grid grid-cols-2 gap-3">
          {options.map((o, k) => {
            const state = picked ? (o.id === sign.id ? "right" : o.id === picked ? "wrong" : "") : "";
            return (
              <button
                key={o.id}
                ref={k === 0 ? first : undefined}
                type="button"
                disabled={!!picked}
                onClick={() => {
                  setPicked(o.id);
                  onDone(o.id === sign.id);
                }}
                className={`flex h-24 items-center justify-center rounded-2xl border-2 text-5xl transition-colors ${
                  state === "right"
                    ? "border-ok bg-surface-2"
                    : state === "wrong"
                      ? "border-warn bg-surface-2"
                      : "border-line hover:border-accent"
                }`}
                aria-label={`${o.glyphs.join(", ")} (${o.roman})`}
              >
                <span lang="bn" className="font-display">
                  {o.glyphs[0]}
                </span>
              </button>
            );
          })}
        </fieldset>
        <div className="min-h-8">
          <Feedback result={result} sign={sign} />
        </div>
      </div>
    </div>
  );
}
