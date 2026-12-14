import { useEffect, useMemo, useRef, useState } from "react";
import { useAppStore } from "../store/useAppStore";
import { searchMoviesPaged, tmdbImage } from "../lib/tmdb";
import { releaseYear } from "../lib/format";
import { buildHref, handleLinkClick } from "../lib/routes";
import { usePagedSearch } from "../lib/usePagedSearch";
import { STATUS_LABELS, type WatchStatus } from "../types";
import {
  BookmarkIcon,
  CheckIcon,
  CloseIcon,
  EyeIcon,
  FilmIcon,
  SearchIcon,
  SlidersIcon,
} from "./Icons";

const ADD_STATUSES: WatchStatus[] = ["to_watch", "watching", "watched"];

const STATUS_BTN: Record<string, typeof BookmarkIcon> = {
  to_watch: BookmarkIcon,
  watching: EyeIcon,
  watched: CheckIcon,
};

function useDebounced<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

export function SearchModal() {
  const open = useAppStore((s) => s.searchOpen);
  const close = useAppStore((s) => s.closeSearch);
  const apiKey = useAppStore((s) => s.apiKey);
  const openSettings = useAppStore((s) => s.openSettings);
  const openAdvanced = useAppStore((s) => s.openAdvanced);
  const addMovieById = useAppStore((s) => s.addMovieById);
  const selectMovie = useAppStore((s) => s.selectMovie);
  const movies = useAppStore((s) => s.movies);

  const savedIds = useMemo(() => new Set(movies.map((m) => m.tmdb_id)), [movies]);

  const [query, setQuery] = useState("");
  const [addingId, setAddingId] = useState<number | null>(null);
  const [activeIdx, setActiveIdx] = useState(-1);
  const itemRefs = useRef<(HTMLLIElement | null)[]>([]);
  const debouncedQuery = useDebounced(query, 350);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setAddingId(null);
      setActiveIdx(-1);
    }
  }, [open]);

  useEffect(() => {
    setActiveIdx(-1);
  }, [debouncedQuery]);

  const { results, isFetching, error, hasMore, loadingMore, loadMore } = usePagedSearch(
    ["search", debouncedQuery],
    open && Boolean(apiKey) && debouncedQuery.trim().length > 0,
    (page) => searchMoviesPaged(debouncedQuery, apiKey!, page),
    60_000,
  );

  useEffect(() => {
    if (activeIdx >= 0) {
      itemRefs.current[activeIdx]?.scrollIntoView({ block: "nearest" });
    }
  }, [activeIdx]);

  if (!open) return null;

  function handleInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (results.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => Math.min(results.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => Math.max(-1, i - 1));
    } else if (e.key === "Enter" && activeIdx >= 0 && results[activeIdx]) {
      e.preventDefault();
      const target = results[activeIdx];
      close();
      selectMovie(target.id);
    }
  }

  async function handleAdd(id: number, status: WatchStatus) {
    setAddingId(id);
    try {
      await addMovieById(id, status);
    } finally {
      setAddingId(null);
    }
  }

  return (
    <div className="overlay items-start justify-center" onMouseDown={close}>
      <div
        className="modal mt-[6vh] flex max-h-[82vh] max-w-2xl flex-col sm:mt-[8vh]"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-3.5">
          <SearchIcon width={18} height={18} className="shrink-0 text-zinc-500" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Search movies on TMDB…"
            className="flex-1 bg-transparent text-[15px] text-zinc-100 outline-none placeholder:text-zinc-500"
          />
          <button onClick={close} aria-label="Close" className="icon-btn p-1.5">
            <CloseIcon width={18} height={18} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {!apiKey ? (
            <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
              <p className="text-sm text-zinc-400">
                Add your free TMDB API key to search for movies.
              </p>
              <button
                onClick={() => {
                  close();
                  openSettings();
                }}
                className="btn btn-primary btn-md"
              >
                Open Settings
              </button>
            </div>
          ) : error ? (
            <div className="px-6 py-16 text-center text-sm text-rose-400">
              {error instanceof Error ? error.message : "Search failed."}
            </div>
          ) : debouncedQuery.trim().length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-6 py-16 text-center text-sm text-zinc-500">
              <span>Start typing to search TMDB by title.</span>
              <button
                type="button"
                onClick={() => {
                  close();
                  openAdvanced();
                }}
                className="btn btn-ghost btn-sm text-xs text-zinc-300"
              >
                <SlidersIcon width={13} height={13} className="text-accent" />
                Or filter by genre, person, year & rating
              </button>
            </div>
          ) : isFetching && results.length === 0 ? (
            <div className="space-y-3 p-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex gap-3">
                  <div className="h-[84px] w-14 shrink-0 rounded-lg skeleton" />
                  <div className="flex-1 space-y-2 py-1">
                    <div className="h-3.5 w-1/2 rounded skeleton" />
                    <div className="h-3 w-4/5 rounded skeleton" />
                    <div className="h-6 w-48 rounded-md skeleton" />
                  </div>
                </div>
              ))}
            </div>
          ) : results.length === 0 ? (
            <div className="px-6 py-16 text-center text-sm text-zinc-500">
              No results for “{debouncedQuery}”.
            </div>
          ) : (
            <>
              <ul className="divide-y divide-white/[0.06]">
                {results.map((r, idx) => {
                  const poster = tmdbImage(r.poster_path, "w185");
                  const saved = savedIds.has(r.id);
                  const busy = addingId === r.id;
                  const highlighted = idx === activeIdx;
                  return (
                    <li
                      key={r.id}
                      ref={(el) => {
                        itemRefs.current[idx] = el;
                      }}
                      className={`flex gap-3.5 px-4 py-3 transition ${
                        highlighted ? "bg-white/[0.06]" : "hover:bg-white/[0.02]"
                      }`}
                    >
                      <a
                        href={buildHref({ movieId: r.id })}
                        onClick={(e) =>
                          handleLinkClick(e, () => {
                            close();
                            selectMovie(r.id);
                          })
                        }
                        className="h-[84px] w-14 shrink-0 overflow-hidden rounded-lg bg-ink-800 ring-1 ring-white/[0.08] transition hover:ring-white/25"
                      >
                        {poster ? (
                          <img src={poster} alt={r.title} className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-zinc-600">
                            <FilmIcon width={20} height={20} />
                          </div>
                        )}
                      </a>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2">
                          <a
                            href={buildHref({ movieId: r.id })}
                            onClick={(e) =>
                              handleLinkClick(e, () => {
                                close();
                                selectMovie(r.id);
                              })
                            }
                            className="truncate text-left text-sm font-semibold text-zinc-100 no-underline transition hover:text-white hover:underline"
                          >
                            {r.title}
                          </a>
                          <span className="shrink-0 text-xs tabular-nums text-zinc-500">
                            {releaseYear(r.release_date)}
                          </span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-zinc-400">
                          {r.overview || "No description available."}
                        </p>

                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          {saved ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-400 ring-1 ring-inset ring-emerald-500/25">
                              <CheckIcon width={12} height={12} /> In library
                            </span>
                          ) : (
                            ADD_STATUSES.map((status) => {
                              const Icon = STATUS_BTN[status];
                              return (
                                <button
                                  key={status}
                                  disabled={busy}
                                  onClick={() => void handleAdd(r.id, status)}
                                  className="inline-flex items-center gap-1 rounded-md bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-zinc-300 ring-1 ring-inset ring-white/[0.08] transition hover:bg-white/[0.12] hover:text-white active:scale-95 disabled:opacity-50"
                                >
                                  <Icon width={12} height={12} />
                                  {STATUS_LABELS[status]}
                                </button>
                              );
                            })
                          )}
                          {busy && <span className="text-[11px] text-zinc-500">Adding…</span>}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
              {hasMore && (
                <div className="border-t border-white/[0.06] p-3 text-center">
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={() => void loadMore()}
                    className="btn btn-secondary btn-sm"
                  >
                    {loadingMore ? "Loading…" : "Load more results"}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
