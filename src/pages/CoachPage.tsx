import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { useApp } from "../app/AppContext";
import { CameraStage } from "../components/CameraStage";
import { ConfidenceRing } from "../components/ConfidenceRing";
import { HandSkeleton } from "../components/HandSkeleton";
import { IconArrow, IconCheck } from "../components/Icons";
import { usePageTitle } from "../components/Layout";
import { MasteryChip, useTemplates } from "../components/SignBits";
import { modelSigns, type Sign, signById } from "../data/signs";
import { useRecognizer } from "../hooks/useRecognizer";
import { load, save } from "../lib/storage";
import { type Correction, corrections } from "../ml/coach";
import type { HandFrame } from "../ml/handTracker";
import { SignStabilizer } from "../ml/stability";
import { NotFoundPage } from "./NotFoundPage";

interface View {
  conf: number;
  progress: number;
  hand: boolean;
  top: number;
  fixes: Correction[];
}
const EMPTY: View = { conf: 0, progress: 0, hand: false, top: -1, fixes: [] };

export function CoachPage() {
  const { signId } = useParams();
  const sign = signById(signId);
  return sign ? <Coach key={sign.id} sign={sign} /> : <NotFoundPage />;
}

function Coach({ sign }: { sign: Sign }) {
  const { t, announce, recordReview, cards } = useApp();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  usePageTitle(`${t.coach.showSign}: ${sign.glyphs[0]}`);

  const templates = useTemplates();
  const tpl = templates?.[sign.id];
  const { classify } = useRecognizer(sign.model);
  const siblings = useMemo(() => modelSigns(sign.model), [sign.model]);
  const pos = siblings.findIndex((s) => s.id === sign.id);
  const prev = siblings[pos - 1];
  const next = siblings[pos + 1];

  const stab = useRef(new SignStabilizer({ threshold: 0.6, holdMs: 900 }));
  const [view, setView] = useState<View>(EMPTY);
  const [success, setSuccess] = useState(false);
  const [marked, setMarked] = useState(false);
  const [autoNext, setAutoNext] = useState<boolean>(() => load("hk:autonext", true));
  const successRef = useRef(false);

  useEffect(() => save("hk:autonext", autoNext), [autoNext]);

  const onFrame = useCallback(
    (hand: HandFrame | null, w: number, h: number) => {
      const r = classify(hand, w, h);
      const s = stab.current.update(r?.probs ?? null, performance.now(), sign.classIndex);
      const fixes = r && tpl && s.conf < 0.6 ? corrections(r.angles, tpl).slice(0, 2) : [];
      setView({ conf: s.conf, progress: s.progress, hand: !!r, top: s.top, fixes });
      if (s.confirmed && !successRef.current) {
        successRef.current = true;
        setSuccess(true);
        recordReview(sign.id, true);
        announce(`${t.coach.announceCorrect}: ${sign.glyphs[0]}`);
      }
    },
    [classify, tpl, sign, recordReview, announce, t],
  );

  useEffect(() => {
    if (!success || !autoNext || !next) return;
    const id = setTimeout(() => navigate(`/learn/${next.id}${params.get("demo") ? "?demo=1" : ""}`), 1400);
    return () => clearTimeout(id);
  }, [success, autoNext, next, navigate, params]);

  const lookAlike = view.top >= 0 && view.top !== sign.classIndex ? siblings[view.top] : undefined;
  const fixText = (c: Correction) =>
    `${t.coach.finger[c.finger]}: ${c.action === "bend" ? t.coach.bend : t.coach.straighten}`;
  const topFix = view.fixes[0] ? fixText(view.fixes[0]) : "";
  useEffect(() => {
    if (topFix) announce(topFix);
  }, [topFix, announce]);

  const status = success
    ? t.coach.correct
    : !view.hand
      ? t.coach.noHand
      : view.progress > 0
        ? t.coach.hold
        : view.fixes.length
          ? null
          : view.conf >= 0.4
            ? t.coach.perfect
            : t.coach.unsure;

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Breadcrumb" className="text-sm text-ink-2">
        <Link to="/learn" className="underline-offset-4 hover:underline">
          {t.nav.learn}
        </Link>{" "}
        / <span lang="bn">{sign.glyphs[0]}</span>
      </nav>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <CameraStage
          onFrame={onFrame}
          highlight={view.fixes.map((f) => f.finger)}
          demoSigns={[sign.id]}
          initialMode={params.get("demo") ? "demo" : "camera"}
          autoStart={!!params.get("start")}
          overlay={
            <ConfidenceRing
              conf={view.conf}
              progress={success ? 1 : view.progress}
              success={success}
              label={t.coach.match}
            />
          }
        />

        <section className="slate flex flex-col gap-5 p-6" aria-labelledby="target-title">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 id="target-title" className="kicker">
                {t.coach.showSign}
              </h1>
              <p className="mt-1 text-sm text-ink-2">
                {pos + 1} {t.coach.progress} {siblings.length}
              </p>
            </div>
            <MasteryChip card={cards[sign.id]} />
          </div>

          <div className="flex items-center gap-5">
            <span lang="bn" className={`font-display text-8xl leading-none ${success ? "pop text-ok" : ""}`}>
              {sign.glyphs[0]}
            </span>
            <div className="flex flex-col gap-1">
              <span className="text-2xl font-semibold">{sign.roman}</span>
              {sign.glyphs.length > 1 && (
                <span className="text-sm text-ink-2">
                  {t.coach.sharedWith}{" "}
                  <span lang="bn" className="font-display text-lg text-ink">
                    {sign.glyphs.join(" · ")}
                  </span>
                </span>
              )}
            </div>
          </div>

          <figure className="flex flex-col items-center rounded-2xl border border-line bg-surface-2 p-3">
            {tpl && (
              <HandSkeleton
                key={sign.id}
                points={tpl.landmarks}
                label={`${t.coach.referenceAlt} ${sign.glyphs[0]}`}
                size={200}
                animate
              />
            )}
            <figcaption className="text-xs text-ink-2">{t.coach.reference}</figcaption>
          </figure>

          <div aria-live="off" className="min-h-[4.5rem] rounded-2xl border border-line p-4">
            <p className="kicker mb-1.5">{t.coach.tips}</p>
            {status && (
              <p className={`flex items-center gap-2 font-semibold ${success ? "text-ok" : ""}`}>
                {success && <IconCheck />} {status}
              </p>
            )}
            {!success && (
              <ul className="mt-1 flex flex-col gap-1">
                {view.fixes.map((c) => (
                  <li key={c.finger} className="font-semibold text-warn">
                    {fixText(c)}
                  </li>
                ))}
                {lookAlike && view.hand && (
                  <li className="text-sm text-ink-2">
                    {t.coach.looksLike}{" "}
                    <span lang="bn" className="font-display text-base text-ink">
                      {lookAlike.glyphs[0]}
                    </span>
                  </li>
                )}
              </ul>
            )}
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-5 accent-[var(--accent)]"
              checked={autoNext}
              onChange={(e) => setAutoNext(e.target.checked)}
            />
            {t.coach.autoNext}
          </label>

          <div className="flex flex-wrap gap-2">
            {prev && (
              <Link to={`/learn/${prev.id}`} className="btn">
                ← {t.coach.prev}
              </Link>
            )}
            <button
              type="button"
              className="btn"
              disabled={marked || success}
              onClick={() => {
                setMarked(true);
                recordReview(sign.id, true);
                announce(t.coach.marked);
              }}
            >
              {marked ? t.coach.marked : t.coach.markPracticed}
            </button>
            {next && (
              <Link to={`/learn/${next.id}`} className="btn btn-primary ml-auto">
                {t.coach.next} <IconArrow />
              </Link>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
