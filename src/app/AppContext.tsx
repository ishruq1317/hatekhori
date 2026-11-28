import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { type Lang, STRINGS, type Strings } from "../i18n/strings";
import { type CardState, newCard, review } from "../lib/srs";
import { load, save } from "../lib/storage";

type Theme = "light" | "dark";

interface AppState {
  lang: Lang;
  t: Strings;
  toggleLang: () => void;
  theme: Theme;
  toggleTheme: () => void;
  /** Polite screen-reader announcement (deduplicated). */
  announce: (msg: string) => void;
  cards: Record<string, CardState>;
  recordReview: (signId: string, ok: boolean) => void;
}

const Ctx = createContext<AppState | null>(null);

function initialLang(): Lang {
  const stored = load<Lang | null>("hk:lang", null);
  if (stored === "bn" || stored === "en") return stored;
  return typeof navigator !== "undefined" && navigator.language?.toLowerCase().startsWith("bn") ? "bn" : "en";
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(initialLang);
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.dataset.theme === "light" ? "light" : "dark",
  );
  const [cards, setCards] = useState<Record<string, CardState>>(() => load("hk:progress:v1", {}));
  const [message, setMessage] = useState("");
  const lastMsg = useRef({ text: "", at: 0 });

  useEffect(() => {
    document.documentElement.lang = lang;
    save("hk:lang", lang);
  }, [lang]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    save("hk:theme", theme);
  }, [theme]);

  const announce = useCallback((msg: string) => {
    const now = Date.now();
    if (msg === lastMsg.current.text && now - lastMsg.current.at < 4000) return;
    lastMsg.current = { text: msg, at: now };
    setMessage("");
    requestAnimationFrame(() => setMessage(msg)); // re-trigger identical messages
  }, []);

  const recordReview = useCallback((signId: string, ok: boolean) => {
    setCards((prev) => {
      const next = { ...prev, [signId]: review(prev[signId] ?? newCard(), ok, Date.now()) };
      save("hk:progress:v1", next);
      return next;
    });
  }, []);

  const value = useMemo<AppState>(
    () => ({
      lang,
      t: STRINGS[lang],
      toggleLang: () => setLang((l) => (l === "en" ? "bn" : "en")),
      theme,
      toggleTheme: () => setTheme((x) => (x === "dark" ? "light" : "dark")),
      announce,
      cards,
      recordReview,
    }),
    [lang, theme, announce, cards, recordReview],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {message}
      </div>
    </Ctx.Provider>
  );
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp must be used inside <AppProvider>");
  return v;
}
