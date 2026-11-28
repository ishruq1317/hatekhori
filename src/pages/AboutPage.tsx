import { useEffect, useState } from "react";
import { useApp } from "../app/AppContext";
import { usePageTitle } from "../components/Layout";
import { GITHUB_URL, HF_MODEL_URL } from "../config";
import { loadMetrics } from "../data/assets";
import { type ModelName, modelSigns } from "../data/signs";

interface ModelMetrics {
  folds: { signer: string; n: number; acc: number; macro_f1: number; baseline_lr_acc: number }[];
  pooled: {
    acc: number;
    macro_f1: number;
    top3_acc: number;
    ece: number;
    baseline_lr_acc: number;
    baseline_lr_macro_f1: number;
  };
  fold_acc_mean: number;
  fold_acc_std: number;
  per_class_f1: number[];
  confusion: number[][];
  n_samples: number;
  n_signers: number;
}
interface Metrics {
  letters: ModelMetrics;
  digits: ModelMetrics;
  extraction: { bdsl47_total: number; bdsl47_detected: number };
}

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

export function AboutPage() {
  const { t } = useApp();
  usePageTitle(t.about.title);
  const [m, setM] = useState<Metrics | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    loadMetrics<Metrics>().then(setM, () => setErr(true));
  }, []);

  return (
    <div className="flex flex-col gap-12">
      <header className="flex max-w-3xl flex-col gap-3">
        <h1 className="text-4xl font-bold">{t.about.title}</h1>
        <p className="text-lg leading-relaxed text-ink-2">{t.about.intro}</p>
      </header>

      <section aria-labelledby="pipe" className="flex flex-col gap-5">
        <h2 id="pipe" className="text-2xl font-bold">
          {t.about.pipelineTitle}
        </h2>
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          {t.about.pipeline.map((s, i) => (
            <li key={s.t} className="slate relative flex flex-col gap-1 p-4">
              <span className="font-display text-2xl text-accent-ink" aria-hidden="true">
                {"১২৩৪৫৬"[i]}
              </span>
              <span className="font-bold">{s.t}</span>
              <span className="text-sm leading-snug text-ink-2">{s.d}</span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="metrics" className="flex flex-col gap-5">
        <div className="flex max-w-3xl flex-col gap-2">
          <h2 id="metrics" className="text-2xl font-bold">
            {t.about.metricsTitle}
          </h2>
          <p className="leading-relaxed text-ink-2">{t.about.metricsIntro}</p>
        </div>
        {err && <p role="alert">{t.about.metricsError}</p>}
        {!m && !err && <p role="status">{t.about.loadingMetrics}</p>}
        {m && (
          <div className="grid gap-5 lg:grid-cols-2">
            <ModelCard title={t.about.lettersModel} mm={m.letters} model="bdsl-letters" />
            <ModelCard title={t.about.digitsModel} mm={m.digits} model="bdsl-digits" />
          </div>
        )}
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <section aria-labelledby="limits" className="slate flex flex-col gap-3 p-6">
          <h2 id="limits" className="text-xl font-bold">
            {t.about.limitsTitle}
          </h2>
          <ul className="flex list-disc flex-col gap-2 pl-5 leading-relaxed text-ink-2">
            {t.about.limits.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </section>
        <div className="flex flex-col gap-5">
          <section aria-labelledby="priv" className="slate flex flex-col gap-2 p-6">
            <h2 id="priv" className="text-xl font-bold">
              {t.about.privacyTitle}
            </h2>
            <p className="leading-relaxed text-ink-2">{t.about.privacy}</p>
          </section>
          <section aria-labelledby="a11y" className="slate flex flex-col gap-2 p-6">
            <h2 id="a11y" className="text-xl font-bold">
              {t.about.a11yTitle}
            </h2>
            <p className="leading-relaxed text-ink-2">{t.about.a11y}</p>
          </section>
        </div>
      </div>

      <section aria-labelledby="credits" className="slate flex flex-col gap-3 p-6">
        <h2 id="credits" className="text-xl font-bold">
          {t.about.creditsTitle}
        </h2>
        <ul className="flex list-disc flex-col gap-1.5 pl-5 leading-relaxed text-ink-2">
          {t.about.credits.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2 pt-2">
          <a className="btn" href={HF_MODEL_URL} target="_blank" rel="noreferrer">
            {t.about.modelCard} ↗
          </a>
          <a className="btn" href={GITHUB_URL} target="_blank" rel="noreferrer">
            {t.about.source} ↗
          </a>
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="flex flex-col rounded-2xl border border-line bg-surface-2 p-3">
      <span className="text-xs font-semibold uppercase tracking-wider text-ink-2">{label}</span>
      <span className="text-2xl font-bold tabular-nums">{value}</span>
      {sub && <span className="text-xs text-ink-2">{sub}</span>}
    </div>
  );
}

function ModelCard({ title, mm, model }: { title: string; mm: ModelMetrics; model: ModelName }) {
  const { t } = useApp();
  const signs = modelSigns(model);
  const glyph = (k: number) => signs[k]?.glyphs[0] ?? `#${k}`;
  const pairs: { a: number; b: number; n: number; rate: number }[] = [];
  mm.confusion.forEach((row, a) => {
    const total = row.reduce((s, v) => s + v, 0) || 1;
    row.forEach((n, b) => {
      if (a !== b && n > 0) pairs.push({ a, b, n, rate: n / total });
    });
  });
  pairs.sort((x, y) => y.rate - x.rate);

  return (
    <article className="slate flex flex-col gap-5 p-6" aria-label={title}>
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-xl font-bold">{title}</h3>
        <span className="text-sm text-ink-2">
          {mm.n_samples.toLocaleString()} {t.about.samples} · {mm.n_signers} {t.about.signers}
        </span>
      </header>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label={t.about.accuracy} value={pct(mm.pooled.acc)} sub={`± ${pct(mm.fold_acc_std)}`} />
        <Stat label={t.about.macroF1} value={pct(mm.pooled.macro_f1)} />
        <Stat label={t.about.top3} value={pct(mm.pooled.top3_acc)} />
        <Stat label={t.about.baseline} value={pct(mm.pooled.baseline_lr_acc)} />
      </div>

      <div className="flex flex-col gap-2">
        <h4 className="text-sm font-semibold text-ink-2">{t.about.perSigner}</h4>
        <ul className="flex flex-col gap-1.5">
          {mm.folds.map((f) => (
            <li key={f.signer} className="grid grid-cols-[6.5rem_1fr_3.5rem] items-center gap-2 text-sm">
              <span className="truncate text-ink-2">{f.signer}</span>
              <span className="h-2.5 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                <span className="block h-full rounded-full bg-accent" style={{ width: pct(f.acc) }} />
              </span>
              <span className="text-right tabular-nums">{pct(f.acc)}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-col gap-2">
        <h4 className="text-sm font-semibold text-ink-2">{t.about.perClass}</h4>
        <ul className="flex flex-wrap gap-1.5">
          {mm.per_class_f1.map((f, k) => (
            <li
              // biome-ignore lint/suspicious/noArrayIndexKey: class index is the identity
              key={k}
              className="flex w-11 flex-col items-center rounded-lg border border-line px-1 py-1 text-xs"
              title={`${glyph(k)} F1 ${pct(f)}`}
            >
              <span lang="bn" className="font-display text-base">
                {glyph(k)}
              </span>
              <span
                className={`tabular-nums ${f < 0.8 ? "text-warn" : f < 0.9 ? "text-accent-ink" : "text-ok"}`}
              >
                {Math.round(f * 100)}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {pairs.length > 0 && (
        <div className="flex flex-col gap-2">
          <h4 className="text-sm font-semibold text-ink-2">{t.about.confusion}</h4>
          <ul className="flex flex-wrap gap-2 text-sm">
            {pairs.slice(0, 5).map((p) => (
              <li key={`${p.a}-${p.b}`} className="chip">
                <span lang="bn" className="font-display text-base">
                  {glyph(p.a)} → {glyph(p.b)}
                </span>
                <span className="tabular-nums">{pct(p.rate)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}
