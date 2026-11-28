import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import { AppProvider } from "./app/AppContext";
import { Layout } from "./components/Layout";
import "./index.css";
import { AboutPage } from "./pages/AboutPage";
import { CoachPage } from "./pages/CoachPage";
import { HomePage } from "./pages/HomePage";
import { LearnPage } from "./pages/LearnPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { PracticePage } from "./pages/PracticePage";
import { SpellPage } from "./pages/SpellPage";
import { TypePage } from "./pages/TypePage";

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: "/", element: <HomePage /> },
      { path: "/learn", element: <LearnPage /> },
      { path: "/learn/:signId", element: <CoachPage /> },
      { path: "/practice", element: <PracticePage /> },
      { path: "/spell", element: <SpellPage /> },
      { path: "/type", element: <TypePage /> },
      { path: "/how-it-works", element: <AboutPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <AppProvider>
      <RouterProvider router={router} />
    </AppProvider>
  </StrictMode>,
);

// Offline support: cache the app shell + models after the first visit (production only).
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}
