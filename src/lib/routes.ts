import type { MouseEvent } from "react";
import type { LibraryTab } from "../types";
import type { AppView, PersonRef } from "../store/useAppStore";

interface RouteTarget {
  view?: AppView;
  tab?: LibraryTab;
  q?: string;
  movieId?: number | null;
  person?: PersonRef | null;
  settings?: boolean;
}

const VALID_VIEWS: AppView[] = ["library", "insights", "discover", "recommend"];
const VALID_TABS: LibraryTab[] = ["all", "to_watch", "watching", "watched", "dropped", "favorites", "diary"];

/** Build an app-relative URL that works both at "/" locally and "/movie-tracker/" on GitHub Pages. */
export function buildHref(target: RouteTarget): string {
  const base = import.meta.env.BASE_URL || "/";
  const params = new URLSearchParams();

  if (target.view) params.set("view", target.view);
  if (target.view === "library" && target.tab) params.set("tab", target.tab);
  if (target.q?.trim()) params.set("q", target.q.trim());
  if (target.movieId != null) params.set("movie", String(target.movieId));
  if (target.person) {
    params.set("person", target.person.name);
    params.set("role", target.person.role);
  }
  if (target.settings) params.set("settings", "1");

  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

/** Parse initial deep-link state from the browser URL query string. */
export function parseLocationRoute() {
  if (typeof window === "undefined") {
    return {
      hasView: false,
      hasTab: false,
      view: "discover" as AppView,
      tab: "to_watch" as LibraryTab,
      q: "",
      movieId: null as number | null,
      person: null as PersonRef | null,
      settings: false,
    };
  }
  const params = new URLSearchParams(window.location.search);
  const rawView = params.get("view") as AppView | null;
  const rawTab = params.get("tab") as LibraryTab | null;
  const rawMovie = params.get("movie");
  const rawPerson = params.get("person");
  const rawRole = params.get("role");
  const rawQ = params.get("q") ?? "";
  const settings = params.get("settings") === "1";

  const hasView = Boolean(rawView && VALID_VIEWS.includes(rawView));
  const hasTab = Boolean(rawTab && VALID_TABS.includes(rawTab));
  const movieId = rawMovie && /^\d+$/.test(rawMovie) ? Number(rawMovie) : null;
  const person: PersonRef | null = rawPerson
    ? { name: rawPerson, role: rawRole === "director" ? "director" : "cast" }
    : null;

  return {
    hasView,
    hasTab,
    view: hasView ? rawView! : hasTab ? ("library" as AppView) : ("discover" as AppView),
    tab: hasTab ? rawTab! : ("to_watch" as LibraryTab),
    q: rawQ,
    movieId,
    person,
    settings,
  };
}

/** Sync the address bar without page reload, preserving Supabase auth hashes if present. */
export function syncBrowserUrl(target: RouteTarget): void {
  if (typeof window === "undefined") return;
  const next = buildHref(target) + window.location.hash;
  const cur = window.location.pathname + window.location.search + window.location.hash;
  if (next !== cur) {
    window.history.replaceState(null, "", next);
  }
}

/** Allow native browser handling for right-click, middle-click, Ctrl/Cmd/Shift+click. */
export function handleLinkClick(e: MouseEvent, action: () => void): void {
  if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
    e.preventDefault();
    action();
  }
}
