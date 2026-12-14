import { useMemo } from "react";
import { useAppStore } from "../store/useAppStore";
import {
  SORT_LABELS,
  STATUS_ORDER,
  tabLabel,
  type LibrarySort,
  type LibraryTab,
  type MovieView,
} from "../types";
import { randomQuote } from "../lib/quotes";
import { computeInsights } from "../lib/stats";
import { tmdbImage } from "../lib/tmdb";
import { buildHref, handleLinkClick } from "../lib/routes";
import { MovieCard } from "./MovieCard";
import { MovieListItem } from "./MovieListItem";
import {
  CloseIcon,
  FilmIcon,
  LayoutGridIcon,
  ListIcon,
  PlusIcon,
  SearchIcon,
  StarIcon,
} from "./Icons";

const EMPTY_COPY: Record<string, string> = {
  all: "Movies you add to any list will show up here.",
  to_watch: "Movies you plan to watch will show up here.",
  watching: "Movies you're currently watching will show up here.",
  watched: "Movies you've finished will show up here.",
  dropped: "Movies you stopped watching will show up here.",
  favorites: "Mark movies with the heart to collect favorites here.",
};

function sortMovies(list: MovieView[], sortBy: LibrarySort): MovieView[] {
  if (sortBy === "recent") return list;
  const copy = [...list];
  switch (sortBy) {
    case "rating":
      return copy.sort(
        (a, b) => (b.rating ?? -1) - (a.rating ?? -1) || a.title.localeCompare(b.title),
      );
    case "year":
      return copy.sort(
        (a, b) =>
          (b.release_date ?? "").localeCompare(a.release_date ?? "") ||
          a.title.localeCompare(b.title),
      );
    case "title":
      return copy.sort((a, b) => a.title.localeCompare(b.title));
    case "runtime":
      return copy.sort(
        (a, b) => (b.runtime ?? -1) - (a.runtime ?? -1) || a.title.localeCompare(b.title),
      );
    default:
      return list;
  }
}

export function LibraryView() {
  const movies = useAppStore((s) => s.movies);
  const activeTab = useAppStore((s) => s.activeTab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const filter = useAppStore((s) => s.libraryFilter);
  const setFilter = useAppStore((s) => s.setLibraryFilter);
  const filterLibraryBy = useAppStore((s) => s.filterLibraryBy);
  const layout = useAppStore((s) => s.layout);
  const setLayout = useAppStore((s) => s.setLayout);
  const gridSize = useAppStore((s) => s.gridSize);
  const sortBy = useAppStore((s) => s.sortBy);
  const setSortBy = useAppStore((s) => s.setSortBy);
  const selectMovie = useAppStore((s) => s.selectMovie);
  const openSearch = useAppStore((s) => s.openSearch);
  const setView = useAppStore((s) => s.setView);
  const cloud = useAppStore((s) => s.cloud);
  const guest = useAppStore((s) => s.guest);
  const userEmail = useAppStore((s) => s.userEmail);

  const tabCounts = useMemo(() => {
    const counts: Record<LibraryTab, number> = {
      all: movies.length,
      to_watch: 0,
      watching: 0,
      watched: 0,
      dropped: 0,
      favorites: 0,
    };
    for (const m of movies) {
      counts[m.status] += 1;
      if (m.favorite === 1) counts.favorites += 1;
    }
    return counts;
  }, [movies]);

  const inTab = useMemo(
    () =>
      activeTab === "all"
        ? movies
        : activeTab === "favorites"
          ? movies.filter((m) => m.favorite === 1)
          : movies.filter((m) => m.status === activeTab),
    [movies, activeTab],
  );

  const visible = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const filtered = !q
      ? inTab
      : inTab.filter((m) => {
          const haystack = [
            m.title,
            m.director ?? "",
            m.platform ?? "",
            ...m.tags,
            ...m.genres,
          ]
            .join(" ")
            .toLowerCase();
          return haystack.includes(q);
        });
    return sortMovies(filtered, sortBy);
  }, [inTab, filter, sortBy]);

  const topTags = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of movies) {
      for (const t of m.tags) {
        const clean = t.trim();
        if (clean) map.set(clean, (map.get(clean) ?? 0) + 1);
      }
    }
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 18);
  }, [movies]);

  const insights = useMemo(() => computeInsights(movies, "all"), [movies]);

  const heroMovie = useMemo(() => {
    const withBackdrop = movies.filter((m) => m.backdrop_path);
    return (
      withBackdrop.find((m) => m.favorite === 1 && (m.rating ?? 0) >= 8) ??
      withBackdrop.find((m) => m.favorite === 1) ??
      withBackdrop.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))[0] ??
      null
    );
  }, [movies]);

  const heroBackdrop = heroMovie ? tmdbImage(heroMovie.backdrop_path, "w780") : null;
  const emptyQuote = useMemo(() => randomQuote(), [activeTab]);

  const gridClass =
    gridSize === "small"
      ? "grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-3.5"
      : gridSize === "large"
        ? "grid grid-cols-[repeat(auto-fill,minmax(186px,1fr))] gap-5"
        : "grid grid-cols-[repeat(auto-fill,minmax(142px,1fr))] gap-4";

  const tabs: LibraryTab[] = ["all", ...STATUS_ORDER, "favorites"];
  const userHandle = cloud && !guest && userEmail ? userEmail.split("@")[0] : null;
  const maxRatingBar = Math.max(1, ...insights.ratingDistribution);

  const pickRandomMovie = () => {
    if (visible.length === 0) return;
    const chosen = visible[Math.floor(Math.random() * visible.length)];
    selectMovie(chosen.tmdb_id);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Profile-style Backdrop Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-ink-900">
        {heroBackdrop && (
          <img
            src={heroBackdrop}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover opacity-30 blur-[1px] scale-105"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/75 to-ink-950/40" />

        <div className="relative flex flex-col gap-4 px-5 py-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-zinc-400">
              {userHandle ? `${userHandle}'s collection` : "Personal collection"}
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">
              {tabLabel(activeTab)}
            </h1>
            <p className="mt-1 text-[12.5px] text-zinc-400 tabular-nums">
              {visible.length} {visible.length === 1 ? "film" : "films"}
              {filter.trim() ? ` matching "${filter.trim()}"` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 border-t border-white/[0.08] pt-3 sm:border-t-0 sm:pt-0">
            <div className="text-left sm:text-right">
              <div className="text-lg font-semibold font-mono text-zinc-100 tabular-nums leading-none">
                {tabCounts.watched}
              </div>
              <div className="mt-1 text-[10.5px] uppercase tracking-wider text-zinc-500">
                Watched
              </div>
            </div>
            <div className="text-left sm:text-right">
              <div className="text-lg font-semibold font-mono text-zinc-100 tabular-nums leading-none">
                {tabCounts.to_watch}
              </div>
              <div className="mt-1 text-[10.5px] uppercase tracking-wider text-zinc-500">
                Queued
              </div>
            </div>
            <div className="text-left sm:text-right">
              <div className="text-lg font-semibold font-mono text-zinc-100 tabular-nums leading-none">
                {tabCounts.favorites}
              </div>
              <div className="mt-1 text-[10.5px] uppercase tracking-wider text-zinc-500">
                Favorites
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Horizontal Status Pill Tabs (Real <a href> Links) */}
      <nav
        aria-label="Library categories"
        className="scroll-row flex items-center gap-1.5 overflow-x-auto border-b border-white/[0.07] pb-3"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab;
          return (
            <a
              key={tab}
              href={buildHref({ view: "library", tab })}
              onClick={(e) => handleLinkClick(e, () => setActiveTab(tab))}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition ${
                active
                  ? "bg-white/[0.11] text-white ring-1 ring-inset ring-white/[0.14]"
                  : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
              }`}
            >
              <span>{tabLabel(tab)}</span>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-mono tabular-nums ${
                  active ? "bg-white/10 text-zinc-100" : "bg-white/[0.05] text-zinc-500"
                }`}
              >
                {tabCounts[tab]}
              </span>
            </a>
          );
        })}
      </nav>

      {/* Main 2-Column Editorial Split */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_268px] gap-6 items-start">
        <div className="min-w-0 space-y-4">
          {(inTab.length > 0 || filter.trim().length > 0) && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
                <SearchIcon
                  width={14}
                  height={14}
                  className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500"
                />
                <input
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  placeholder="Filter title, director, tag..."
                  className="h-8 w-full rounded-lg bg-ink-900 pl-8 pr-7 text-[12.5px] text-zinc-100 outline-none ring-1 ring-inset ring-white/[0.09] transition placeholder:text-zinc-500 focus:ring-white/35"
                />
                {filter && (
                  <button
                    type="button"
                    onClick={() => setFilter("")}
                    aria-label="Clear filter"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-zinc-500 transition hover:bg-white/10 hover:text-white"
                  >
                    <CloseIcon width={13} height={13} />
                  </button>
                )}
              </div>

              <div className="ml-auto flex items-center gap-2">
                {activeTab === "to_watch" && visible.length > 1 && (
                  <button
                    type="button"
                    onClick={pickRandomMovie}
                    title="Pick a random movie from To Watch"
                    className="btn btn-secondary btn-sm text-[12px]"
                  >
                    Pick random
                  </button>
                )}

                <select
                  aria-label="Sort library"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as LibrarySort)}
                  className="select-pill"
                >
                  {(Object.keys(SORT_LABELS) as LibrarySort[]).map((k) => (
                    <option key={k} value={k} className="bg-ink-900 text-white">
                      {SORT_LABELS[k]}
                    </option>
                  ))}
                </select>

                <div className="inline-flex rounded-lg bg-ink-900 p-0.5 ring-1 ring-inset ring-white/[0.09]">
                  <button
                    type="button"
                    onClick={() => setLayout("grid")}
                    title="Grid view"
                    aria-label="Grid view"
                    aria-pressed={layout === "grid"}
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition ${
                      layout === "grid"
                        ? "bg-white/[0.14] text-white"
                        : "text-zinc-500 hover:text-zinc-200"
                    }`}
                  >
                    <LayoutGridIcon width={14} height={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLayout("list")}
                    title="List view"
                    aria-label="List view"
                    aria-pressed={layout === "list"}
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition ${
                      layout === "list"
                        ? "bg-white/[0.14] text-white"
                        : "text-zinc-500 hover:text-zinc-200"
                    }`}
                  >
                    <ListIcon width={14} height={14} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {visible.length === 0 && filter.trim() ? (
            <div className="card py-14 px-6 flex flex-col items-center justify-center gap-3 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-ink-950 text-zinc-400 ring-1 ring-white/[0.08]">
                <SearchIcon width={20} height={20} />
              </span>
              <p className="text-[13.5px] font-medium text-zinc-200">
                No matches for "{filter.trim()}"
              </p>
              <button type="button" onClick={() => setFilter("")} className="btn btn-secondary btn-sm">
                Clear filter
              </button>
            </div>
          ) : visible.length === 0 ? (
            <div className="card py-14 px-6 flex flex-col items-center justify-center gap-4 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-ink-950 text-zinc-400 ring-1 ring-white/[0.08]">
                <FilmIcon width={22} height={22} />
              </span>
              <div>
                <p className="text-[14px] font-semibold text-zinc-100">
                  No movies in {tabLabel(activeTab)}
                </p>
                <p className="mt-1 text-[12.5px] text-zinc-500">{EMPTY_COPY[activeTab]}</p>
              </div>
              <button type="button" onClick={openSearch} className="btn btn-primary btn-sm">
                <PlusIcon width={15} height={15} strokeWidth={2.25} />
                Add a movie
              </button>
              <figure className="mt-2 max-w-sm">
                <blockquote className="font-serif text-[13px] italic leading-snug text-zinc-400">
                  "{emptyQuote.quote}"
                </blockquote>
                <figcaption className="mt-1.5 text-[11px] text-zinc-500">
                  {emptyQuote.movie} · {emptyQuote.year}
                </figcaption>
              </figure>
            </div>
          ) : layout === "list" ? (
            <div key={`list-${activeTab}-${sortBy}`} className="animate-fade-in flex flex-col gap-2">
              {visible.map((movie) => (
                <MovieListItem
                  key={movie.tmdb_id}
                  movie={movie}
                  onClick={() => selectMovie(movie.tmdb_id)}
                />
              ))}
            </div>
          ) : (
            <div key={`grid-${activeTab}-${sortBy}`} className={`animate-fade-in ${gridClass}`}>
              {visible.map((movie) => (
                <MovieCard
                  key={movie.tmdb_id}
                  movie={movie}
                  onClick={() => selectMovie(movie.tmdb_id)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Right Editorial Sidebar: Tags + Ratings */}
        <aside className="space-y-4 lg:sticky lg:top-6">
          <div className="card p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-white/[0.07] pb-2">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.09em] text-zinc-300">
                Tags
              </h2>
              {filter.trim() && (
                <button
                  type="button"
                  onClick={() => setFilter("")}
                  className="text-[11px] text-zinc-400 hover:text-zinc-100"
                >
                  Clear
                </button>
              )}
            </div>
            {topTags.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {topTags.map(([tag, count]) => {
                  const active = filter.trim().toLowerCase() === tag.toLowerCase();
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() =>
                        active ? setFilter("") : filterLibraryBy(tag)
                      }
                      className={`chip ${
                        active ? "!bg-white/15 !text-white !ring-white/30" : ""
                      }`}
                    >
                      <span>#{tag}</span>
                      <span className="font-mono text-[10px] text-zinc-500">{count}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-[12px] text-zinc-500 leading-relaxed">
                Add tags inside any film to organize your shelves by mood, festival, or theme.
              </p>
            )}
          </div>

          <div className="card p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-white/[0.07] pb-2">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.09em] text-zinc-300">
                Ratings
              </h2>
              <a
                href={buildHref({ view: "insights" })}
                onClick={(e) => handleLinkClick(e, () => setView("insights"))}
                className="text-[11px] font-medium text-zinc-400 hover:text-accent transition-colors"
              >
                Full stats →
              </a>
            </div>

            {insights.ratedCount > 0 && insights.avgRating != null ? (
              <div className="space-y-3">
                <div className="flex items-baseline justify-between">
                  <div className="flex items-center gap-1.5">
                    <StarIcon width={14} height={14} className="text-accent" />
                    <span className="text-xl font-semibold font-mono text-zinc-100 tabular-nums">
                      {(insights.avgRating / 2).toFixed(1)}
                    </span>
                    <span className="text-[11px] text-zinc-500">/ 5 avg</span>
                  </div>
                  <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
                    {insights.ratedCount} rated
                  </span>
                </div>

                <div className="flex h-14 items-end gap-1 pt-1" aria-label="Rating distribution">
                  {insights.ratingDistribution.map((count, idx) => {
                    const pct = Math.max(6, Math.round((count / maxRatingBar) * 100));
                    const stars = (idx + 1) / 2;
                    return (
                      <div
                        key={idx}
                        title={`${stars}★: ${count} ${count === 1 ? "film" : "films"}`}
                        className="flex flex-1 flex-col items-center justify-end h-full"
                      >
                        <div
                          style={{ height: `${count > 0 ? pct : 4}%` }}
                          className={`w-full rounded-t-sm transition-all ${
                            count > 0 ? "bg-accent/80 hover:bg-accent" : "bg-white/[0.06]"
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-between text-[10px] font-mono text-zinc-500">
                  <span>0.5★</span>
                  <span>2.5★</span>
                  <span>5★</span>
                </div>
              </div>
            ) : (
              <p className="text-[12px] text-zinc-500 leading-relaxed">
                Rate films from 0.5 to 5 stars to build your rating curve.
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
