import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { discoverSearch, getDiscoverList, searchMovies, tmdbImage, type DiscoverCategory } from "../lib/tmdb";
import { useAppStore } from "../store/useAppStore";
import { PosterAddCard } from "./PosterAddCard";
import { StarRating } from "./StarRating";
import { buildHref, handleLinkClick } from "../lib/routes";
import { formatDate, releaseYear } from "../lib/format";
import { MOVIE_QUOTES } from "../lib/quotes";
import { FilmIcon } from "./Icons";
import type { MovieView } from "../types";

const CATEGORIES: { key: DiscoverCategory; title: string }[] = [
  { key: "trending", title: "Trending this week" },
  { key: "popular", title: "Popular right now" },
  { key: "top_rated", title: "All-time top rated" },
  { key: "now_playing", title: "In theatres" },
  { key: "upcoming", title: "Coming soon" },
];

const GENRE_ROWS: { id: number; name: string }[] = [
  { id: 28, name: "Action" },
  { id: 35, name: "Comedy" },
  { id: 18, name: "Drama" },
  { id: 878, name: "Science Fiction" },
  { id: 27, name: "Horror" },
  { id: 16, name: "Animation" },
  { id: 53, name: "Thriller" },
  { id: 10749, name: "Romance" },
];

function RowSkeleton() {
  return (
    <div className="flex gap-3.5 overflow-hidden">
      {Array.from({ length: 7 }).map((_, i) => (
        <div key={i} className="w-[144px] shrink-0 space-y-2">
          <div className="skeleton aspect-[2/3] rounded-xl" />
          <div className="skeleton h-3.5 w-3/4 rounded" />
          <div className="skeleton h-3 w-1/3 rounded" />
        </div>
      ))}
    </div>
  );
}

interface RowProps {
  title: string;
  queryKey: unknown[];
  fetcher: () => Promise<import("../types").TmdbSearchResult[]>;
  actionLabel?: string;
  onAction?: () => void;
}

function MovieRow({ title, queryKey, fetcher, actionLabel, onAction }: RowProps) {
  const apiKey = useAppStore((s) => s.apiKey);
  const movies = useAppStore((s) => s.movies);
  const selectMovie = useAppStore((s) => s.selectMovie);
  const addMovieById = useAppStore((s) => s.addMovieById);
  const [busyId, setBusyId] = useState<number | null>(null);

  const savedIds = useMemo(
    () => new Set(movies.map((m) => m.tmdb_id)),
    [movies]
  );

  const query = useQuery({
    queryKey,
    queryFn: fetcher,
    enabled: Boolean(apiKey),
    staleTime: 1000 * 60 * 30,
  });

  const handleAdd = async (tmdbId: number, status: "to_watch" | "watched") => {
    setBusyId(tmdbId);
    try {
      await addMovieById(tmdbId, status);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section>
      <div className="mb-3.5 flex items-baseline justify-between border-b border-white/[0.08] pb-2">
        <h2 className="text-[11.5px] font-semibold uppercase tracking-[0.09em] text-zinc-200">
          {title}
        </h2>
        {onAction && actionLabel && (
          <button
            type="button"
            onClick={onAction}
            className="text-[11.5px] font-medium text-zinc-400 hover:text-accent transition-colors"
          >
            {actionLabel}
          </button>
        )}
      </div>

      {query.isLoading && <RowSkeleton />}
      {query.error && (
        <p className="text-xs text-rose-400 py-4">{(query.error as Error).message}</p>
      )}
      {query.data && (
        <div className="scroll-row flex gap-3.5 overflow-x-auto pb-2">
          {query.data.map((m) => (
            <div key={m.id} className="w-[144px] shrink-0">
              <PosterAddCard
                movie={m}
                saved={savedIds.has(m.id)}
                busy={busyId === m.id}
                onOpen={() => selectMovie(m.id)}
                onAdd={() => handleAdd(m.id, "to_watch")}
                onMarkWatched={() => handleAdd(m.id, "watched")}
              />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function LazyGenreRow({
  genreId,
  genreName,
  apiKey,
  onExplore,
}: {
  genreId: number;
  genreName: string;
  apiKey: string;
  onExplore: () => void;
}) {
  const [visible, setVisible] = useState(false);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || visible) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { rootMargin: "240px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [visible]);

  return (
    <div ref={hostRef}>
      {visible ? (
        <MovieRow
          title={genreName}
          queryKey={["discover", "genre", genreId, apiKey]}
          fetcher={() => discoverSearch({ genreId, sortBy: "popularity.desc" }, apiKey)}
          actionLabel="Explore more →"
          onAction={onExplore}
        />
      ) : (
        <section>
          <div className="mb-3.5 flex items-baseline justify-between border-b border-white/[0.08] pb-2">
            <h2 className="text-[11.5px] font-semibold uppercase tracking-[0.09em] text-zinc-200">
              {genreName}
            </h2>
          </div>
          <RowSkeleton />
        </section>
      )}
    </div>
  );
}

function DiarySnippetCard({
  movie,
  onOpen,
}: {
  movie: MovieView;
  onOpen: () => void;
}) {
  const poster = tmdbImage(movie.poster_path, "w185");
  const yr = releaseYear(movie.release_date);
  const latestDate = movie.watch_dates[0];
  const textSnippet = movie.review || movie.notes;

  return (
    <div className="card p-3.5 flex gap-3.5 hover:border-white/[0.14] transition-colors">
      <a
        href={buildHref({ movieId: movie.tmdb_id })}
        onClick={(e) => handleLinkClick(e, onOpen)}
        className="w-14 aspect-[2/3] shrink-0 overflow-hidden rounded-lg bg-ink-800 border border-white/[0.06]"
      >
        {poster ? (
          <img
            src={poster}
            alt={movie.title}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-zinc-600">
            <FilmIcon width={20} height={20} />
          </div>
        )}
      </a>

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <a
            href={buildHref({ movieId: movie.tmdb_id })}
            onClick={(e) => handleLinkClick(e, onOpen)}
            className="truncate text-[14px] font-semibold text-zinc-100 hover:text-accent transition-colors"
          >
            {movie.title}
          </a>
          {yr && <span className="shrink-0 text-[11px] font-mono text-zinc-500">{yr}</span>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {movie.rating !== null && <StarRating value={movie.rating} size={13} />}
          {latestDate && (
            <span className="text-[11px] font-mono text-zinc-500">
              Logged {formatDate(latestDate)}
            </span>
          )}
        </div>

        {textSnippet ? (
          movie.spoiler ? (
            <p className="text-[12px] italic text-zinc-500">
              Review marked as spoiler — open film to reveal.
            </p>
          ) : (
            <p className="line-clamp-2 text-[12.5px] leading-relaxed text-zinc-400">
              {textSnippet}
            </p>
          )
        ) : (
          <p className="text-[12px] text-zinc-500">
            {movie.favorite ? "Marked as favorite" : "Watched"}
          </p>
        )}
      </div>
    </div>
  );
}

export function DiscoverView() {
  const apiKey = useAppStore((s) => s.apiKey);
  const movies = useAppStore((s) => s.movies);
  const userEmail = useAppStore((s) => s.userEmail);
  const cloud = useAppStore((s) => s.cloud);
  const guest = useAppStore((s) => s.guest);

  const openSettings = useAppStore((s) => s.openSettings);
  const openAdvanced = useAppStore((s) => s.openAdvanced);
  const selectMovie = useAppStore((s) => s.selectMovie);
  const showToast = useAppStore((s) => s.showToast);
  const setView = useAppStore((s) => s.setView);
  const setActiveTab = useAppStore((s) => s.setActiveTab);

  const [quoteIdx, setQuoteIdx] = useState(() =>
    Math.floor(Math.random() * MOVIE_QUOTES.length),
  );
  const [openingQuote, setOpeningQuote] = useState(false);
  const quote = MOVIE_QUOTES[quoteIdx % MOVIE_QUOTES.length];

  async function openQuotedFilm() {
    const localMatch = movies.find(
      (m) =>
        m.title.toLowerCase() === quote.movie.toLowerCase() &&
        (!m.release_date || m.release_date.startsWith(String(quote.year))),
    );
    if (localMatch) {
      selectMovie(localMatch.tmdb_id);
      return;
    }
    if (!apiKey || openingQuote) return;
    setOpeningQuote(true);
    try {
      const results = await searchMovies(quote.movie, apiKey);
      const exact =
        results.find((r) => r.release_date?.startsWith(String(quote.year))) ?? results[0];
      if (exact) selectMovie(exact.id);
      else showToast(`Couldn't find "${quote.movie}" on TMDB`, { tone: "error" });
    } catch {
      showToast(`Couldn't load "${quote.movie}"`, { tone: "error" });
    } finally {
      setOpeningQuote(false);
    }
  }

  const userHandle =
    cloud && !guest && userEmail ? userEmail.split("@")[0] : null;

  const recentDiary = useMemo(
    () =>
      movies
        .filter((m) => m.status === "watched" || Boolean(m.review) || Boolean(m.rating))
        .slice(0, 4),
    [movies]
  );

  if (!apiKey) {
    return (
      <div className="card p-10 text-center max-w-md mx-auto mt-10">
        <p className="text-sm font-medium text-zinc-100">TMDB key required to browse</p>
        <p className="mt-1.5 text-xs text-zinc-400 leading-relaxed">
          Add your free TMDB API key in settings to browse trending, top-rated, and genre rows.
        </p>
        <button type="button" onClick={openSettings} className="btn btn-primary btn-sm mt-5">
          Open settings
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-9 animate-fade-in">
      <section>
        <h1 className="text-2xl md:text-[28px] font-semibold tracking-tight text-zinc-50">
          {userHandle ? `Welcome back, ${userHandle}` : "Discover cinema"}
        </h1>
        <div className="mt-2.5 flex flex-col items-start">
          <button
            type="button"
            onClick={() => setQuoteIdx((i) => (i + 1) % MOVIE_QUOTES.length)}
            title="Click for another quote"
            className="text-left focus:outline-none group"
          >
            <blockquote className="font-serif text-[15px] italic leading-relaxed text-zinc-300 transition-colors group-hover:text-zinc-100">
              “{quote.quote}”
            </blockquote>
          </button>
          <button
            type="button"
            disabled={openingQuote}
            onClick={() => void openQuotedFilm()}
            title={`Open ${quote.movie} (${quote.year})`}
            className="mt-1 text-[12px] text-zinc-500 underline-offset-2 transition-colors hover:text-accent hover:underline"
          >
            — {quote.movie} ({quote.year})
          </button>
        </div>
      </section>

      {CATEGORIES.map((c) => (
        <MovieRow
          key={c.key}
          title={c.title}
          queryKey={["discover", c.key, apiKey]}
          fetcher={() => getDiscoverList(c.key, apiKey)}
        />
      ))}

      {recentDiary.length > 0 && (
        <section>
          <div className="mb-3.5 flex items-baseline justify-between border-b border-white/[0.08] pb-2">
            <h2 className="text-[11.5px] font-semibold uppercase tracking-[0.09em] text-zinc-200">
              Recent from your diary
            </h2>
            <a
              href={buildHref({ view: "library", tab: "watched" })}
              onClick={(e) =>
                handleLinkClick(e, () => {
                  setActiveTab("watched");
                  setView("library");
                })
              }
              className="text-[11.5px] font-medium text-zinc-400 hover:text-accent transition-colors"
            >
              View library →
            </a>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {recentDiary.map((m) => (
              <DiarySnippetCard
                key={m.tmdb_id}
                movie={m}
                onOpen={() => selectMovie(m.tmdb_id)}
              />
            ))}
          </div>
        </section>
      )}

      {GENRE_ROWS.slice(0, 6).map((g) => (
        <LazyGenreRow
          key={g.id}
          genreId={g.id}
          genreName={g.name}
          apiKey={apiKey}
          onExplore={() => openAdvanced(g.id)}
        />
      ))}
    </div>
  );
}
