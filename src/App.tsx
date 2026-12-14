import { lazy, Suspense, useEffect } from "react";
import { useAppStore } from "./store/useAppStore";
import { buildHref, handleLinkClick } from "./lib/routes";
import { Navbar } from "./components/Navbar";
import { LibraryView } from "./components/LibraryView";
import { SearchModal } from "./components/SearchModal";
import { MovieDetail } from "./components/MovieDetail";
import { SettingsModal } from "./components/SettingsModal";
import { PersonModal } from "./components/PersonModal";
import { AdvancedSearchModal } from "./components/AdvancedSearchModal";
import { AuthGate } from "./components/AuthGate";
import { CloseIcon } from "./components/Icons";

const StatsView = lazy(() =>
  import("./components/StatsView").then((m) => ({ default: m.StatsView })),
);
const DiscoverView = lazy(() =>
  import("./components/DiscoverView").then((m) => ({ default: m.DiscoverView })),
);
const RecommendationsView = lazy(() =>
  import("./components/RecommendationsView").then((m) => ({ default: m.RecommendationsView })),
);

function ViewFallback() {
  return (
    <div className="space-y-6 animate-fade-in">
      <div className="h-5 w-40 rounded-lg skeleton" />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 md:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="space-y-2">
            <div className="aspect-[2/3] w-full rounded-lg skeleton" />
            <div className="h-3 w-3/4 rounded skeleton" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  const init = useAppStore((s) => s.init);
  const loading = useAppStore((s) => s.loading);
  const error = useAppStore((s) => s.error);
  const view = useAppStore((s) => s.view);
  const activeTab = useAppStore((s) => s.activeTab);
  const setView = useAppStore((s) => s.setView);
  const openSearch = useAppStore((s) => s.openSearch);
  const openSettings = useAppStore((s) => s.openSettings);
  const closeTopModal = useAppStore((s) => s.closeTopModal);
  const advancedOpen = useAppStore((s) => s.advancedOpen);
  const cloud = useAppStore((s) => s.cloud);
  const needsAuth = useAppStore((s) => s.needsAuth);
  const toast = useAppStore((s) => s.toast);
  const dismissToast = useAppStore((s) => s.dismissToast);

  useEffect(() => {
    void init();
  }, [init]);

  // Global keyboard shortcuts (silent, no visual badges).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openSearch();
        return;
      }
      if (e.key === "Escape") {
        closeTopModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openSearch, closeTopModal]);

  if (cloud && needsAuth) return <AuthGate />;

  return (
    <div className="flex h-screen h-[100dvh] w-screen flex-col overflow-hidden bg-ink-950">
      <Navbar />

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <main className="mx-auto w-full max-w-[1100px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {loading ? (
            <ViewFallback />
          ) : error ? (
            <div className="flex py-24 items-center justify-center text-sm text-rose-400">
              {error}
            </div>
          ) : view === "insights" ? (
            <div key="insights" className="animate-fade-in">
              <Suspense fallback={<ViewFallback />}>
                <StatsView />
              </Suspense>
            </div>
          ) : view === "discover" ? (
            <div key="discover" className="animate-fade-in">
              <Suspense fallback={<ViewFallback />}>
                <DiscoverView />
              </Suspense>
            </div>
          ) : view === "recommend" ? (
            <div key="recommend" className="animate-fade-in">
              <Suspense fallback={<ViewFallback />}>
                <RecommendationsView />
              </Suspense>
            </div>
          ) : (
            <LibraryView />
          )}
        </main>

        <footer className="mt-10 border-t border-white/[0.06] bg-ink-950/60">
          <div className="mx-auto flex max-w-[1100px] flex-col items-center justify-between gap-3 px-4 py-6 text-[12px] text-zinc-500 sm:flex-row sm:px-6">
            <nav className="flex flex-wrap items-center justify-center gap-5" aria-label="Footer navigation">
              <a
                href={buildHref({ view: "discover" })}
                onClick={(e) => handleLinkClick(e, () => setView("discover"))}
                className="transition-colors hover:text-zinc-200"
              >
                Discover
              </a>
              <a
                href={buildHref({ view: "library", tab: activeTab })}
                onClick={(e) => handleLinkClick(e, () => setView("library"))}
                className="transition-colors hover:text-zinc-200"
              >
                Films
              </a>
              <a
                href={buildHref({ view: "recommend" })}
                onClick={(e) => handleLinkClick(e, () => setView("recommend"))}
                className="transition-colors hover:text-zinc-200"
              >
                For You
              </a>
              <a
                href={buildHref({ view: "insights" })}
                onClick={(e) => handleLinkClick(e, () => setView("insights"))}
                className="transition-colors hover:text-zinc-200"
              >
                Stats
              </a>
              <a
                href={buildHref({ settings: true })}
                onClick={(e) => handleLinkClick(e, openSettings)}
                className="transition-colors hover:text-zinc-200"
              >
                Settings
              </a>
            </nav>
            <p className="text-[11.5px] text-zinc-500">
              Movie Tracker · Film metadata powered by TMDB
            </p>
          </div>
        </footer>
      </div>

      <SearchModal />
      <MovieDetail />
      <PersonModal />
      {advancedOpen && <AdvancedSearchModal />}
      <SettingsModal />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`animate-toast-in fixed bottom-5 left-1/2 z-[70] flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-lg px-3.5 py-2.5 text-[13px] shadow-[0_12px_36px_rgba(0,0,0,0.65)] ring-1 ${
            toast.tone === "error"
              ? "bg-rose-950 text-rose-100 ring-rose-500/40"
              : "bg-ink-850 text-zinc-100 ring-white/[0.12]"
          }`}
        >
          <span className="truncate">{toast.message}</span>
          {toast.actionLabel && toast.onAction && (
            <button
              type="button"
              onClick={() => {
                const act = toast.onAction;
                dismissToast();
                act?.();
              }}
              className="shrink-0 rounded-md bg-zinc-100 px-2.5 py-1 text-[11.5px] font-semibold text-zinc-950 transition hover:bg-white active:scale-95"
            >
              {toast.actionLabel}
            </button>
          )}
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Dismiss notification"
            className="shrink-0 rounded p-0.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
          >
            <CloseIcon width={13} height={13} />
          </button>
        </div>
      )}
    </div>
  );
}
