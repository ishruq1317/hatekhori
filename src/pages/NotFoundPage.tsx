import { Link } from "react-router";
import { useApp } from "../app/AppContext";
import { usePageTitle } from "../components/Layout";

export function NotFoundPage() {
  const { t } = useApp();
  usePageTitle(t.notFound.title);
  return (
    <div className="slate mx-auto flex max-w-lg flex-col items-center gap-4 p-10 text-center">
      <span lang="bn" className="font-display text-8xl text-accent-ink" aria-hidden="true">
        ?
      </span>
      <h1 className="text-3xl font-bold">{t.notFound.title}</h1>
      <p className="text-ink-2">{t.notFound.body}</p>
      <Link to="/" className="btn btn-primary">
        {t.notFound.home}
      </Link>
    </div>
  );
}
