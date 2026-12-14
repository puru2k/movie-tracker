import { useState } from "react";
import { useAppStore, type AppView } from "../store/useAppStore";
import { buildHref, handleLinkClick } from "../lib/routes";
import {
  ChartIcon,
  CloseIcon,
  CompassIcon,
  FilmIcon,
  MenuIcon,
  SearchIcon,
  SettingsIcon,
  SlidersIcon,
  SparkIcon,
} from "./Icons";

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  const view = useAppStore((s) => s.view);
  const activeTab = useAppStore((s) => s.activeTab);
  const moviesCount = useAppStore((s) => s.movies.length);
  const cloud = useAppStore((s) => s.cloud);
  const guest = useAppStore((s) => s.guest);
  const userEmail = useAppStore((s) => s.userEmail);

  const setView = useAppStore((s) => s.setView);
  const openSearch = useAppStore((s) => s.openSearch);
  const openAdvanced = useAppStore((s) => s.openAdvanced);
  const openSettings = useAppStore((s) => s.openSettings);
  const openSignIn = useAppStore((s) => s.openSignIn);

  const navItems: {
    id: AppView;
    label: string;
    icon: typeof CompassIcon;
    count?: number;
  }[] = [
    { id: "discover", label: "Discover", icon: CompassIcon },
    { id: "library", label: "Films", icon: FilmIcon, count: moviesCount },
    { id: "recommend", label: "For You", icon: SparkIcon },
    { id: "insights", label: "Stats", icon: ChartIcon },
  ];

  const targetFor = (id: AppView) =>
    id === "library" ? { view: "library" as const, tab: activeTab } : { view: id };

  const navigate = (id: AppView) => {
    setView(id);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 shrink-0 border-b border-white/[0.06] bg-ink-950/92 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1100px] items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-5">
          <a
            href={buildHref({ view: "discover" })}
            onClick={(e) => handleLinkClick(e, () => navigate("discover"))}
            className="group flex shrink-0 items-center gap-2.5 whitespace-nowrap"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent shadow-sm transition-transform group-hover:scale-105">
              <FilmIcon width={16} height={16} className="text-ink-950" />
            </div>
            <span className="text-[15px] font-semibold tracking-tight text-zinc-100">
              Movie Tracker
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-1" aria-label="Primary navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              return (
                <a
                  key={item.id}
                  href={buildHref(targetFor(item.id))}
                  onClick={(e) => handleLinkClick(e, () => navigate(item.id))}
                  className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
                    active
                      ? "bg-white/[0.09] text-white"
                      : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100"
                  }`}
                >
                  <Icon
                    width={14}
                    height={14}
                    className={active ? "text-accent" : "text-zinc-500"}
                  />
                  <span>{item.label}</span>
                  {typeof item.count === "number" && item.count > 0 && (
                    <span
                      className={`ml-0.5 rounded px-1.5 py-0.5 text-[10px] font-mono tabular-nums ${
                        active
                          ? "bg-accent/20 text-accent"
                          : "bg-white/[0.06] text-zinc-400"
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </a>
              );
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
          <div className="inline-flex h-8 shrink-0 items-center overflow-hidden rounded-lg bg-[#f4f4f5] text-[#09090b] shadow-sm">
            <button
              type="button"
              onClick={openSearch}
              title="Search and add films"
              className="inline-flex h-full items-center gap-1.5 px-3 text-[12.5px] font-semibold transition-colors hover:bg-white cursor-pointer whitespace-nowrap"
            >
              <SearchIcon width={13} height={13} />
              <span className="hidden sm:inline">Search &amp; add</span>
              <span className="sm:hidden">Search</span>
            </button>
            <span className="h-4 w-px bg-black/15" aria-hidden="true" />
            <button
              type="button"
              onClick={() => openAdvanced()}
              title="Advanced search"
              aria-label="Advanced search"
              className="inline-flex h-full w-8 items-center justify-center transition-colors hover:bg-white cursor-pointer"
            >
              <SlidersIcon width={14} height={14} />
            </button>
          </div>

          {cloud && guest && (
            <button
              type="button"
              onClick={openSignIn}
              className="hidden sm:inline-flex btn btn-ghost btn-sm whitespace-nowrap"
            >
              Sign in
            </button>
          )}

          <a
            href={buildHref({ settings: true })}
            onClick={(e) => handleLinkClick(e, openSettings)}
            className="icon-btn relative h-8 w-8 shrink-0"
            aria-label="Settings and data"
            title={
              cloud && !guest && userEmail
                ? `Signed in as ${userEmail} — Settings`
                : "Settings & Data"
            }
          >
            <SettingsIcon width={16} height={16} />
            {cloud && !guest && (
              <span
                className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-emerald-400"
                aria-hidden="true"
              />
            )}
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="md:hidden icon-btn h-8 w-8 shrink-0"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <CloseIcon width={16} height={16} /> : <MenuIcon width={16} height={16} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-white/[0.06] bg-ink-900/95 px-4 py-3 space-y-1 animate-fade-in">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <a
                key={item.id}
                href={buildHref(targetFor(item.id))}
                onClick={(e) => handleLinkClick(e, () => navigate(item.id))}
                className={`flex items-center justify-between rounded-lg px-3 py-2 text-[13.5px] font-medium transition-colors ${
                  active
                    ? "bg-white/[0.09] text-white"
                    : "text-zinc-300 hover:bg-white/[0.04] hover:text-zinc-100"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    width={15}
                    height={15}
                    className={active ? "text-accent" : "text-zinc-500"}
                  />
                  <span>{item.label}</span>
                </span>
                {typeof item.count === "number" && item.count > 0 && (
                  <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[11px] font-mono text-zinc-400 tabular-nums">
                    {item.count}
                  </span>
                )}
              </a>
            );
          })}

          {cloud && guest && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                openSignIn();
              }}
              className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-[13.5px] font-medium text-accent hover:bg-white/[0.04] text-left"
            >
              <span>Sign in to sync library</span>
            </button>
          )}
        </div>
      )}
    </header>
  );
}
