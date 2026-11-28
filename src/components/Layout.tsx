import { useEffect, useRef } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { useApp } from "../app/AppContext";
import { IconBook, IconHand, IconInfo, IconMoon, IconRepeat, IconSpell, IconSun, IconType } from "./Icons";

const NAV = [
  { to: "/learn", key: "learn", Icon: IconBook },
  { to: "/practice", key: "practice", Icon: IconRepeat },
  { to: "/spell", key: "spell", Icon: IconSpell },
  { to: "/type", key: "type", Icon: IconType },
  { to: "/how-it-works", key: "about", Icon: IconInfo },
] as const;

export function Layout() {
  const { t, toggleLang, theme, toggleTheme } = useApp();
  const { pathname } = useLocation();
  const first = useRef(true);

  // SPA accessibility: on navigation, move focus to the new page's heading and scroll to top.
  // biome-ignore lint/correctness/useExhaustiveDependencies: pathname is the trigger, not an input
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo(0, 0);
    const h1 = document.querySelector<HTMLElement>("main h1");
    h1?.setAttribute("tabindex", "-1");
    h1?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="btn btn-primary fixed left-3 top-3 z-50 -translate-y-24 focus:translate-y-0">
        {t.skip}
      </a>

      <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur supports-[backdrop-filter]:bg-bg/70">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-xl"
            aria-label={`${t.appName} — ${t.nav.home}`}
          >
            <span className="grid size-9 place-items-center rounded-xl bg-accent text-on-accent">
              <IconHand width={22} height={22} />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-xl">হাতেখড়ি</span>
              <span className="text-[0.7rem] font-semibold tracking-[0.18em] text-ink-2 uppercase">
                Hatekhori
              </span>
            </span>
          </Link>

          <nav aria-label="Primary" className="ml-auto hidden md:block">
            <ul className="flex items-center gap-1">
              {NAV.map(({ to, key }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    className={({ isActive }) =>
                      `btn btn-ghost text-[0.95rem] ${isActive ? "bg-surface-2 text-accent-ink" : "text-ink-2"}`
                    }
                  >
                    {t.nav[key]}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          <div className="ml-auto flex items-center gap-1 md:ml-2">
            <button
              type="button"
              className="btn btn-ghost px-3"
              onClick={toggleLang}
              aria-label={t.langSwitchLabel}
            >
              <span lang={t.langSwitch === "বাংলা" ? "bn" : "en"}>{t.langSwitch}</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost px-3"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? t.themeToLight : t.themeToDark}
            >
              {theme === "dark" ? <IconSun /> : <IconMoon />}
            </button>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 md:pb-16 md:pt-10">
        <Outlet />
      </main>

      <footer className="border-t border-line pb-24 md:pb-0">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-6 text-sm text-ink-2">
          <p>{t.footer.privacy}</p>
          <p>{t.footer.data}</p>
        </div>
      </footer>

      {/* Mobile tab bar */}
      <nav
        aria-label="Primary mobile"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <ul className="grid grid-cols-5">
          {NAV.map(({ to, key, Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  `flex min-h-[60px] flex-col items-center justify-center gap-0.5 px-1 text-[0.7rem] font-semibold leading-tight ${
                    isActive ? "text-accent-ink" : "text-ink-2"
                  }`
                }
              >
                <Icon />
                <span className="text-center">{t.nav[key]}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

/** Sets document.title for the current page. */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · Hatekhori · হাতেখড়ি`;
  }, [title]);
}
