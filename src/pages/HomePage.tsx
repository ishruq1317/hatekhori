import { Link } from "react-router";
import { useApp } from "../app/AppContext";
import { HandSkeleton } from "../components/HandSkeleton";
import { IconArrow, IconCamera, IconHand, IconLock, IconPlay } from "../components/Icons";
import { usePageTitle } from "../components/Layout";
import { useTemplates } from "../components/SignBits";
import { LETTER_SIGNS } from "../data/signs";

export function HomePage() {
  const { t } = useApp();
  usePageTitle(t.nav.home);
  const templates = useTemplates();
  const first = LETTER_SIGNS[0];
  const tpl = templates?.[first.id];

  return (
    <div className="flex flex-col gap-16 md:gap-24">
      <section className="grid items-center gap-10 md:grid-cols-[1.15fr_1fr]" aria-labelledby="hero-title">
        <div className="flex flex-col gap-6">
          <p className="kicker">{t.home.kicker}</p>
          <h1 id="hero-title" className="text-[2.6rem] font-bold leading-[1.05] tracking-tight md:text-6xl">
            {t.home.title}
          </h1>
          <p className="max-w-xl text-lg leading-relaxed text-ink-2">{t.home.body}</p>
          <div className="flex flex-wrap gap-3">
            <Link to={`/learn/${first.id}?start=1`} className="btn btn-primary px-6 text-base">
              <IconCamera /> {t.home.tryFirst}
            </Link>
            <Link to={`/learn/${first.id}?demo=1`} className="btn px-6 text-base">
              <IconPlay /> {t.home.demo}
            </Link>
          </div>
          <p className="flex items-center gap-2 text-sm text-ink-2">
            <IconLock width={16} height={16} /> {t.camera.privacy}
          </p>
        </div>

        <figure className="slate relative mx-auto flex w-full max-w-md flex-col items-center gap-2 p-8">
          <span
            lang="bn"
            className="font-display absolute left-6 top-4 text-7xl text-accent-ink"
            aria-hidden="true"
          >
            {first.glyphs[0]}
          </span>
          {tpl ? (
            <HandSkeleton
              points={tpl.landmarks}
              label={`${t.coach.referenceAlt} ${first.glyphs[0]}`}
              size={280}
              animate
            />
          ) : (
            <div className="grid size-[280px] place-items-center text-ink-2">
              <IconHand width={96} height={96} />
            </div>
          )}
          <figcaption className="text-center text-sm text-ink-2">{t.home.nameNote}</figcaption>
        </figure>
      </section>

      <section aria-labelledby="why-title" className="flex flex-col gap-6">
        <h2 id="why-title" className="text-3xl font-bold">
          {t.home.whyTitle}
        </h2>
        <ul className="grid gap-4 md:grid-cols-3">
          {t.home.stats.map((s) => (
            <li key={s.big} className="slate flex flex-col gap-2 p-6">
              <span className="text-3xl font-bold text-accent-ink">{s.big}</span>
              <span className="leading-relaxed text-ink-2">{s.text}</span>
            </li>
          ))}
        </ul>
        <div className="slate flex flex-col gap-2 p-6 md:flex-row md:items-center md:gap-8">
          <h3 className="shrink-0 text-xl font-bold md:w-72">{t.home.whoTitle}</h3>
          <p className="leading-relaxed text-ink-2">{t.home.who}</p>
        </div>
      </section>

      <section aria-labelledby="features-title" className="flex flex-col gap-6">
        <h2 id="features-title" className="text-3xl font-bold">
          {t.home.featuresTitle}
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {t.home.features.map((f, i) => (
            <li key={f.title} className="slate flex flex-col gap-2 p-6">
              <span className="font-display text-3xl text-accent-ink" aria-hidden="true">
                {"১২৩৪"[i]}
              </span>
              <h3 className="text-lg font-bold">{f.title}</h3>
              <p className="leading-relaxed text-ink-2">{f.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="slate flex flex-col gap-2 p-6">
          <h2 className="text-xl font-bold">{t.home.privacyTitle}</h2>
          <p className="leading-relaxed text-ink-2">{t.home.privacy}</p>
        </div>
        <div className="slate flex flex-col gap-2 p-6">
          <h2 className="text-xl font-bold">{t.home.scopeTitle}</h2>
          <p className="leading-relaxed text-ink-2">{t.home.scope}</p>
        </div>
      </section>

      <div className="flex justify-center">
        <Link to="/learn" className="btn btn-primary px-8 text-lg">
          {t.home.learnCta} <IconArrow />
        </Link>
      </div>
    </div>
  );
}
