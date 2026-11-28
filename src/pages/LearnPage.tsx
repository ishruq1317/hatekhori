import { Link } from "react-router";
import { useApp } from "../app/AppContext";
import { usePageTitle } from "../components/Layout";
import { MasteryChip, masteryOf } from "../components/SignBits";
import { LESSONS, SIGNS } from "../data/signs";

export function LearnPage() {
  const { t, cards, lang } = useApp();
  usePageTitle(t.learn.title);
  const mastered = SIGNS.filter((s) => masteryOf(cards[s.id]) === "mastered").length;
  const pct = Math.round((mastered / SIGNS.length) * 100);
  const num = (n: number) => n.toLocaleString(lang === "bn" ? "bn-BD" : "en");

  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-4xl font-bold">{t.learn.title}</h1>
          <p className="text-lg text-ink-2">{t.learn.intro}</p>
        </div>
        <div className="slate flex min-w-56 flex-col gap-2 p-4">
          <p className="font-semibold">
            {num(mastered)} / {num(SIGNS.length)} {t.learn.mastered}
          </p>
          <div
            className="h-2.5 overflow-hidden rounded-full bg-surface-2"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={SIGNS.length}
            aria-valuenow={mastered}
            aria-label={t.learn.mastered}
          >
            <div className="h-full rounded-full bg-ok" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </header>

      {(["letter", "digit"] as const).map((kind) => (
        <section key={kind} aria-labelledby={`h-${kind}`} className="flex flex-col gap-5">
          <h2 id={`h-${kind}`} className="text-2xl font-bold">
            {kind === "letter" ? t.learn.letters : t.learn.digits}
          </h2>
          <div className="grid gap-5 md:grid-cols-2">
            {LESSONS.filter((l) => l.kind === kind).map((lesson) => (
              <section
                key={lesson.id}
                aria-labelledby={`h-${lesson.id}`}
                className="slate flex flex-col gap-4 p-5"
              >
                <h3 id={`h-${lesson.id}`} className="kicker">
                  {t.learn.lesson} {num(lesson.n)}
                </h3>
                <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
                  {lesson.signs.map((s) => (
                    <li key={s.id}>
                      <Link
                        to={`/learn/${s.id}`}
                        className="flex h-full flex-col items-center gap-1.5 rounded-2xl border border-line bg-surface-2 p-3 transition-colors hover:border-accent"
                        aria-label={`${s.glyphs.join(", ")} (${s.roman})`}
                      >
                        <span lang="bn" className="font-display text-4xl leading-tight">
                          {s.glyphs[0]}
                        </span>
                        <span className="text-xs text-ink-2">
                          {s.glyphs.length > 1 ? s.glyphs.slice(1).join(" ") : s.roman}
                        </span>
                        <MasteryChip card={cards[s.id]} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
