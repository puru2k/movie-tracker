import { useEffect, useMemo, useState } from "react";
import { formatDate, isoToday, releaseYear, runtimeLabel } from "../lib/format";
import { buildHref, handleLinkClick } from "../lib/routes";
import { useAppStore } from "../store/useAppStore";
import {
  tmdbImage,
  posterSrc,
  getMovieExtras,
  getMovieDetails,
  type MovieExtras,
} from "../lib/tmdb";
import {
  STATUS_LABELS,
  STATUS_ORDER,
  type MovieView,
  type TmdbMovieDetails,
  type WatchStatus,
} from "../types";
import { StarRating } from "./StarRating";
import {
  CheckIcon,
  ChevronLeftIcon,
  CloseIcon,
  FilmIcon,
  HeartIcon,
  PlayIcon,
  PlusIcon,
  StarIcon,
  TrashIcon,
} from "./Icons";

function parseTags(input: string): string[] {
  return Array.from(
    new Set(
      input
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    ),
  );
}

/** Small back button shown when there's nested navigation history to pop. */
function BackButton() {
  const canBack = useAppStore((s) => s.navStack.length > 1);
  const navBack = useAppStore((s) => s.navBack);
  if (!canBack) return null;
  return (
    <button onClick={navBack} title="Back" aria-label="Back" className="icon-btn-glass">
      <ChevronLeftIcon width={18} height={18} />
    </button>
  );
}

/** Shared backdrop-overlapping poster + title + metadata header. */
function MovieHeader({
  title,
  poster,
  releaseDate,
  runtime,
  director,
  genres,
  extras,
  onOpenPerson,
  onFilterGenre,
}: {
  title: string;
  poster: string | null;
  releaseDate: string | null;
  runtime: number | null;
  director: string | null;
  genres: string[];
  extras: MovieExtras | null;
  onOpenPerson: (name: string, role: "director" | "cast") => void;
  onFilterGenre: (genre: string) => void;
}) {
  const yearStr = releaseYear(releaseDate);
  const runtimeStr = runtimeLabel(runtime);

  return (
    <div className="relative z-10 -mt-20 flex flex-col gap-4 sm:flex-row sm:items-end sm:gap-5">
      <div className="aspect-[2/3] w-28 shrink-0 overflow-hidden rounded-xl bg-ink-800 shadow-xl shadow-black/60 ring-1 ring-white/15 sm:w-36">
        {poster ? (
          <img src={poster} alt={title} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-zinc-500">
            <FilmIcon width={30} height={30} />
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1 sm:pb-1">
        <h2 className="text-xl font-semibold leading-tight tracking-tight text-white sm:text-2xl">
          {title}
        </h2>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-zinc-400">
          {yearStr && <span className="font-mono">{yearStr}</span>}
          {runtimeStr && (
            <>
              <span>·</span>
              <span>{runtimeStr}</span>
            </>
          )}
          {director && (
            <>
              <span>·</span>
              <span>
                Directed by{" "}
                <a
                  href={buildHref({ person: { name: director, role: "director" } })}
                  onClick={(e) => handleLinkClick(e, () => onOpenPerson(director, "director"))}
                  className="font-medium text-zinc-200 underline decoration-white/25 underline-offset-2 transition hover:text-white hover:decoration-white"
                >
                  {director}
                </a>
              </span>
            </>
          )}
          {extras?.voteAverage != null && extras.voteAverage > 0 && (
            <>
              <span>·</span>
              <span className="inline-flex items-center gap-1 text-zinc-200">
                <StarIcon width={12} height={12} className="text-accent" />
                <span className="font-mono text-[12px]">{extras.voteAverage.toFixed(1)}</span>
                <span className="text-[11px] text-zinc-500">TMDB</span>
              </span>
            </>
          )}
        </div>

        {genres.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {genres.map((g) => (
              <a
                key={g}
                href={buildHref({ view: "library", tab: "all", q: g })}
                onClick={(e) => handleLinkClick(e, () => onFilterGenre(g))}
                title={`Filter library by ${g}`}
                className="tag no-underline transition hover:bg-white/[0.1] hover:text-zinc-200"
              >
                {g}
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

function CreditRow({
  name,
  subtitle,
  profilePath,
  role,
  onOpen,
}: {
  name: string;
  subtitle: string | null;
  profilePath: string | null;
  role: "director" | "cast";
  onOpen: () => void;
}) {
  const avatar = tmdbImage(profilePath, "w185");
  return (
    <a
      href={buildHref({ person: { name, role } })}
      onClick={(e) => handleLinkClick(e, onOpen)}
      className="group flex items-center gap-2.5 rounded-lg p-1.5 -m-1.5 no-underline transition hover:bg-white/[0.04]"
    >
      <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-white/[0.06] ring-1 ring-white/[0.1] flex items-center justify-center text-[11px] font-medium text-zinc-400">
        {avatar ? (
          <img
            src={avatar}
            alt={name}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : (
          <span>{initialsFor(name)}</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13px] font-medium text-zinc-100 group-hover:text-accent transition-colors">
          {name}
        </div>
        {subtitle && (
          <div className="truncate text-[11.5px] text-zinc-500">{subtitle}</div>
        )}
      </div>
    </a>
  );
}

function CreditsSection({
  castMembers,
  director,
  extras,
  onOpenPerson,
}: {
  castMembers: string[];
  director: string | null;
  extras: MovieExtras | null;
  onOpenPerson: (name: string, role: "director" | "cast") => void;
}) {
  const [tab, setTab] = useState<"cast" | "crew">("cast");

  const castList = useMemo(() => {
    if (extras?.cast && extras.cast.length > 0) return extras.cast;
    return castMembers.map((name) => ({ name, character: null, profilePath: null }));
  }, [extras, castMembers]);

  const crewList = useMemo(() => {
    if (extras?.crew && extras.crew.length > 0) return extras.crew;
    return director ? [{ name: director, job: "Director", profilePath: null }] : [];
  }, [extras, director]);

  if (castList.length === 0 && crewList.length === 0) return null;

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-1.5 border-b border-white/[0.07] pb-2">
        {castList.length > 0 && (
          <button
            type="button"
            onClick={() => setTab("cast")}
            className={`rounded-md px-2.5 py-1 text-[11.5px] font-semibold uppercase tracking-[0.06em] transition ${
              tab === "cast"
                ? "bg-white/[0.1] text-white"
                : "text-zinc-500 hover:text-zinc-200"
            }`}
          >
            Cast
          </button>
        )}
        {crewList.length > 0 && (
          <button
            type="button"
            onClick={() => setTab("crew")}
            className={`rounded-md px-2.5 py-1 text-[11.5px] font-semibold uppercase tracking-[0.06em] transition ${
              tab === "crew"
                ? "bg-white/[0.1] text-white"
                : "text-zinc-500 hover:text-zinc-200"
            }`}
          >
            Crew
          </button>
        )}
      </div>

      {tab === "cast" && castList.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">
          {castList.map((c) => (
            <CreditRow
              key={c.name}
              name={c.name}
              subtitle={c.character}
              profilePath={c.profilePath}
              role="cast"
              onOpen={() => onOpenPerson(c.name, "cast")}
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">
          {crewList.map((c) => (
            <CreditRow
              key={`${c.name}-${c.job}`}
              name={c.name}
              subtitle={c.job}
              profilePath={c.profilePath}
              role={c.job === "Director" ? "director" : "cast"}
              onOpen={() => onOpenPerson(c.name, c.job === "Director" ? "director" : "cast")}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function CollectionSection({
  currentId,
  extras,
}: {
  currentId: number;
  extras: MovieExtras | null;
}) {
  const movies = useAppStore((s) => s.movies);
  const selectMovie = useAppStore((s) => s.selectMovie);

  const collection = extras?.collection;
  if (!collection || collection.parts.length < 2) return null;

  const statusById = new Map(movies.map((m) => [m.tmdb_id, m.status]));
  const watchedInSeries = collection.parts.filter(
    (p) => statusById.get(p.id) === "watched",
  ).length;

  return (
    <section className="space-y-2.5">
      <div className="flex items-baseline justify-between border-b border-white/[0.07] pb-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-400">
          {collection.name}
        </h3>
        <span className="text-[11px] font-mono tabular-nums text-zinc-500">
          {watchedInSeries} / {collection.parts.length} watched
        </span>
      </div>
      <div className="scroll-row flex gap-3 overflow-x-auto pb-1">
        {collection.parts.map((part) => {
          const poster = tmdbImage(part.poster_path, "w185");
          const isCurrent = part.id === currentId;
          const st = statusById.get(part.id);
          return (
            <a
              key={part.id}
              href={buildHref({ movieId: part.id })}
              onClick={(e) => handleLinkClick(e, () => selectMovie(part.id))}
              className={`group w-[78px] shrink-0 text-left no-underline ${
                isCurrent ? "opacity-100" : "opacity-85 hover:opacity-100"
              }`}
            >
              <div
                className={`relative aspect-[2/3] w-full overflow-hidden rounded-lg bg-ink-800 ring-1 transition ${
                  isCurrent
                    ? "ring-2 ring-accent"
                    : "ring-white/[0.08] group-hover:ring-white/30"
                }`}
              >
                {poster ? (
                  <img
                    src={poster}
                    alt={part.title}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-zinc-600">
                    <FilmIcon width={18} height={18} />
                  </div>
                )}
                {st === "watched" && (
                  <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-white shadow">
                    <CheckIcon width={10} height={10} strokeWidth={2.5} />
                  </span>
                )}
              </div>
              <div className="mt-1 line-clamp-2 text-[11px] leading-tight text-zinc-300 group-hover:text-white">
                {part.title}
              </div>
            </a>
          );
        })}
      </div>
    </section>
  );
}

function ExtrasSidebarCard({ extras }: { extras: MovieExtras | null }) {
  if (!extras || (!extras.trailerUrl && extras.providers.length === 0)) return null;
  return (
    <div className="inset-panel p-3.5 space-y-2.5">
      <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-400">
        Where to watch{extras.providerRegion ? ` (${extras.providerRegion})` : ""}
      </div>
      {extras.providers.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {extras.providers.slice(0, 5).map((p) => (
            <span key={p} className="tag-brand">
              {p}
            </span>
          ))}
        </div>
      )}
      {extras.trailerUrl && (
        <a
          href={extras.trailerUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-secondary btn-sm w-full no-underline"
        >
          <PlayIcon width={13} height={13} />
          Watch trailer
        </a>
      )}
    </div>
  );
}

/** Top-level: keep one stable modal shell so switching preview -> library never flashes. */
export function MovieDetail() {
  const selectedId = useAppStore((s) => s.selectedId);
  const clearSelection = useAppStore((s) => s.clearSelection);
  const movies = useAppStore((s) => s.movies);
  const libMovie = useMemo(
    () => movies.find((m) => m.tmdb_id === selectedId) ?? null,
    [movies, selectedId],
  );

  if (selectedId == null) return null;
  return (
    <div className="overlay items-start justify-center overflow-y-auto" onMouseDown={clearSelection}>
      <div className="modal my-[4vh] max-w-4xl" onMouseDown={(e) => e.stopPropagation()}>
        {libMovie ? <LibraryDetail movie={libMovie} /> : <PreviewDetail id={selectedId} />}
      </div>
    </div>
  );
}

function LibraryDetail({ movie }: { movie: MovieView }) {
  const clearSelection = useAppStore((s) => s.clearSelection);
  const setStatus = useAppStore((s) => s.setStatus);
  const setRating = useAppStore((s) => s.setRating);
  const setNotes = useAppStore((s) => s.setNotes);
  const setRewatchCount = useAppStore((s) => s.setRewatchCount);
  const setPlatform = useAppStore((s) => s.setPlatform);
  const setTags = useAppStore((s) => s.setTags);
  const setFavorite = useAppStore((s) => s.setFavorite);
  const openPerson = useAppStore((s) => s.openPerson);
  const setWatchDates = useAppStore((s) => s.setWatchDates);
  const setReview = useAppStore((s) => s.setReview);
  const setSpoiler = useAppStore((s) => s.setSpoiler);
  const removeMovie = useAppStore((s) => s.removeMovie);
  const filterLibraryBy = useAppStore((s) => s.filterLibraryBy);
  const showToast = useAppStore((s) => s.showToast);
  const searchOpen = useAppStore((s) => s.searchOpen);
  const settingsOpen = useAppStore((s) => s.settingsOpen);
  const advancedOpen = useAppStore((s) => s.advancedOpen);
  const apiKey = useAppStore((s) => s.apiKey);
  const watchRegion = useAppStore((s) => s.watchRegion);

  const [notesDraft, setNotesDraft] = useState("");
  const [reviewDraft, setReviewDraft] = useState("");
  const [platformDraft, setPlatformDraft] = useState("");
  const [tagsDraft, setTagsDraft] = useState("");
  const [newDate, setNewDate] = useState(isoToday());
  const [extras, setExtras] = useState<MovieExtras | null>(null);
  const [spoilerRevealed, setSpoilerRevealed] = useState(false);

  useEffect(() => {
    setNotesDraft(movie.notes ?? "");
    setReviewDraft(movie.review ?? "");
    setPlatformDraft(movie.platform ?? "");
    setTagsDraft(movie.tags.join(", "));
    setNewDate(isoToday());
    setSpoilerRevealed(false);
  }, [movie.tmdb_id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setExtras(null);
    if (!apiKey) return;
    let cancelled = false;
    getMovieExtras(movie.tmdb_id, apiKey, watchRegion)
      .then((e) => {
        if (!cancelled) setExtras(e);
      })
      .catch(() => {
        /* best-effort */
      });
    return () => {
      cancelled = true;
    };
  }, [movie.tmdb_id, apiKey, watchRegion]);

  const poster = posterSrc(movie, "w342");
  const backdrop = tmdbImage(movie.backdrop_path, "w780");
  const isWatched = movie.status === "watched";
  const watchDates = [...movie.watch_dates].sort().reverse();
  const dateUnknown = isWatched && watchDates.length === 0;

  async function handleStatus(status: WatchStatus) {
    await setStatus(movie.tmdb_id, status);
    if (status === "watched" && movie.watch_dates.length === 0) {
      await setWatchDates(movie.tmdb_id, [isoToday()]);
    }
  }

  // Keyboard quick-logging inside Film Detail (1-5 rate, 0 clear, f favorite, w watched).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (searchOpen || settingsOpen || advancedOpen) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      const key = e.key.toLowerCase();
      if (key >= "1" && key <= "5") {
        e.preventDefault();
        void setRating(movie.tmdb_id, Number(key) * 2);
        showToast(`Rated ${key}★`);
      } else if (key === "0") {
        e.preventDefault();
        void setRating(movie.tmdb_id, null);
        showToast("Rating cleared");
      } else if (key === "f") {
        e.preventDefault();
        void setFavorite(movie.tmdb_id, !movie.favorite);
      } else if (key === "w") {
        e.preventDefault();
        void (async () => {
          await setStatus(movie.tmdb_id, "watched");
          if (movie.watch_dates.length === 0) {
            await setWatchDates(movie.tmdb_id, [isoToday()]);
          }
          showToast(`Marked “${movie.title}” as watched`);
        })();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    movie.tmdb_id,
    movie.title,
    movie.favorite,
    movie.watch_dates.length,
    searchOpen,
    settingsOpen,
    advancedOpen,
    setRating,
    setFavorite,
    setStatus,
    setWatchDates,
    showToast,
  ]);

  function addWatchDate(date: string) {
    if (!date) return;
    void setWatchDates(movie.tmdb_id, [...movie.watch_dates, date]);
  }

  function removeWatchDate(date: string) {
    void setWatchDates(
      movie.tmdb_id,
      movie.watch_dates.filter((d) => d !== date),
    );
  }

  return (
    <>
      <div className="relative h-44 sm:h-52 w-full bg-ink-800">
        {backdrop && (
          <img src={backdrop} alt="" className="h-full w-full object-cover opacity-45" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-ink-900 via-ink-900/50 to-transparent" />
        <div className="absolute left-3 top-3">
          <BackButton />
        </div>
        <div className="absolute right-3 top-3 flex items-center gap-2">
          <button
            onClick={() => setFavorite(movie.tmdb_id, !movie.favorite)}
            title={movie.favorite ? "Remove from favorites" : "Add to favorites"}
            aria-label="Toggle favorite"
            className={`icon-btn-glass ${movie.favorite ? "text-rose-500 hover:text-rose-400" : ""}`}
          >
            <HeartIcon
              width={18}
              height={18}
              fill={movie.favorite ? "currentColor" : "none"}
            />
          </button>
          <button onClick={clearSelection} aria-label="Close" className="icon-btn-glass">
            <CloseIcon width={18} height={18} />
          </button>
        </div>
      </div>

      <div className="px-4 pb-6 sm:px-6">
        <MovieHeader
          title={movie.title}
          poster={poster}
          releaseDate={movie.release_date}
          runtime={movie.runtime}
          director={movie.director}
          genres={movie.genres}
          extras={extras}
          onOpenPerson={openPerson}
          onFilterGenre={filterLibraryBy}
        />

        {/* 2-Column Editorial Layout */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-[1fr_284px] gap-6 items-start">
          {/* Left Column: Synopsis, Cast, Diary & Review */}
          <div className="space-y-6 min-w-0">
            {movie.overview && (
              <section className="space-y-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-400">
                  Synopsis
                </h3>
                <p className="text-[14px] leading-relaxed text-zinc-300">{movie.overview}</p>
              </section>
            )}

            <CreditsSection
              key={movie.tmdb_id}
              castMembers={movie.cast_members}
              director={movie.director}
              extras={extras}
              onOpenPerson={openPerson}
            />

            <CollectionSection currentId={movie.tmdb_id} extras={extras} />

            <section className="inset-panel p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-300">
                  Review & Notes
                </h3>
                <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-zinc-400">
                  <input
                    type="checkbox"
                    checked={movie.spoiler === 1}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      if (checked) setSpoilerRevealed(true);
                      void setSpoiler(movie.tmdb_id, checked);
                    }}
                    className="h-3.5 w-3.5 accent-zinc-100"
                  />
                  Contains spoilers
                </label>
              </div>

              {movie.spoiler === 1 && !spoilerRevealed && (reviewDraft.trim() || notesDraft.trim()) ? (
                <div className="flex items-center justify-between gap-3 rounded-lg bg-ink-950 px-3.5 py-4 ring-1 ring-white/[0.08]">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-accent/15 px-2 py-0.5 text-[11px] font-medium text-accent ring-1 ring-inset ring-accent/25">
                      Spoiler
                    </span>
                    <span className="text-[12.5px] text-zinc-400">
                      Review and notes hidden to prevent spoilers.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSpoilerRevealed(true)}
                    className="btn btn-secondary btn-sm shrink-0"
                  >
                    Reveal
                  </button>
                </div>
              ) : (
                <>
                  {movie.spoiler === 1 && (
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 rounded-md bg-accent/15 px-2 py-0.5 text-[11px] font-medium text-accent ring-1 ring-inset ring-accent/25">
                        Spoiler-tagged
                      </span>
                      {(reviewDraft.trim() || notesDraft.trim()) && (
                        <button
                          type="button"
                          onClick={() => setSpoilerRevealed(false)}
                          className="text-[11px] text-zinc-500 transition hover:text-zinc-200"
                        >
                          Hide
                        </button>
                      )}
                    </div>
                  )}
                  <input
                    value={reviewDraft}
                    onChange={(e) => setReviewDraft(e.target.value)}
                    onBlur={() => void setReview(movie.tmdb_id, reviewDraft.trim() || null)}
                    placeholder="One-line verdict..."
                    className="field"
                  />
                  <textarea
                    value={notesDraft}
                    onChange={(e) => setNotesDraft(e.target.value)}
                    onBlur={() => void setNotes(movie.tmdb_id, notesDraft.trim() || null)}
                    rows={4}
                    placeholder="Long review — thoughts, favorite quotes, memorable scenes..."
                    className="field resize-y leading-relaxed"
                  />
                </>
              )}
            </section>
          </div>

          {/* Right Column: Action Panel (Letterboxd-style sidebar) */}
          <aside className="space-y-3.5">
            <div className="inset-panel p-4 space-y-4">
              <div>
                <div className="field-label">Status</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {STATUS_ORDER.map((status) => {
                    const active = movie.status === status;
                    return (
                      <button
                        key={status}
                        onClick={() => void handleStatus(status)}
                        className={`rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium transition ${
                          active
                            ? "bg-zinc-100 text-zinc-950"
                            : "bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        {STATUS_LABELS[status]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-lg bg-ink-950/75 p-3 ring-1 ring-white/[0.06] text-center space-y-1.5">
                <div className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-zinc-400">
                  Your rating
                </div>
                <div className="flex justify-center">
                  <StarRating
                    value={movie.rating}
                    onChange={(v) => void setRating(movie.tmdb_id, v)}
                  />
                </div>
                <div className="text-[11.5px] font-mono tabular-nums text-zinc-400">
                  {movie.rating != null ? `${(movie.rating / 2).toFixed(1)} / 5 stars` : "Click to rate"}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="text-[12px] font-medium text-zinc-400">Rewatches</span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => void setRewatchCount(movie.tmdb_id, movie.rewatch_count - 1)}
                    disabled={movie.rewatch_count <= 0}
                    className="flex h-7 w-7 items-center justify-center rounded-md bg-white/5 text-sm text-zinc-200 transition hover:bg-white/10 disabled:opacity-40"
                  >
                    −
                  </button>
                  <span className="min-w-7 text-center text-[12.5px] font-semibold font-mono tabular-nums text-zinc-100">
                    {movie.rewatch_count}×
                  </span>
                  <button
                    onClick={() => void setRewatchCount(movie.tmdb_id, movie.rewatch_count + 1)}
                    className="flex h-7 w-7 items-center justify-center rounded-md bg-white/5 text-sm text-zinc-200 transition hover:bg-white/10"
                  >
                    +
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="field-label mb-0">
                    Watch dates{watchDates.length > 0 ? ` (${watchDates.length})` : ""}
                  </span>
                  <button
                    type="button"
                    onClick={() => addWatchDate(isoToday())}
                    className="text-[11px] font-medium text-accent hover:underline"
                  >
                    + Log today
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="date"
                    value={newDate}
                    max={isoToday()}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="field !py-1.5 !text-[12px] flex-1"
                  />
                  <button
                    type="button"
                    onClick={() => addWatchDate(newDate)}
                    className="btn btn-secondary btn-sm shrink-0"
                  >
                    Add
                  </button>
                </div>
                {dateUnknown && (
                  <p className="mt-1.5 text-[11px] text-zinc-500">Watched · date unknown</p>
                )}
                {watchDates.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {watchDates.map((d) => (
                      <span
                        key={d}
                        className="inline-flex items-center gap-1 rounded-md bg-white/[0.06] px-2 py-0.5 text-[11px] text-zinc-200"
                      >
                        {formatDate(d)}
                        <button
                          onClick={() => removeWatchDate(d)}
                          aria-label={`Remove ${d}`}
                          className="text-zinc-500 transition hover:text-rose-400"
                        >
                          <CloseIcon width={11} height={11} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="field-label">Where you watched it</div>
                <input
                  value={platformDraft}
                  onChange={(e) => setPlatformDraft(e.target.value)}
                  onBlur={() => void setPlatform(movie.tmdb_id, platformDraft.trim() || null)}
                  placeholder="e.g. Theatre, Blu-ray, MUBI"
                  className="field"
                />
              </div>

              <div>
                <div className="field-label">Tags</div>
                <input
                  value={tagsDraft}
                  onChange={(e) => setTagsDraft(e.target.value)}
                  onBlur={() => void setTags(movie.tmdb_id, parseTags(tagsDraft))}
                  placeholder="Comma-separated, e.g. Noir, 70mm"
                  className="field"
                />
                {movie.tags.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {movie.tags.map((t) => (
                      <a
                        key={t}
                        href={buildHref({ view: "library", tab: "all", q: t })}
                        onClick={(e) => handleLinkClick(e, () => filterLibraryBy(t))}
                        title={`Filter library by #${t}`}
                        className="tag-brand no-underline transition hover:bg-white/[0.14] hover:text-white"
                      >
                        #{t}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <ExtrasSidebarCard extras={extras} />

            <button
              onClick={() => void removeMovie(movie.tmdb_id)}
              className="btn btn-danger btn-md w-full border border-rose-500/15"
            >
              <TrashIcon width={15} height={15} />
              Remove from library
            </button>
          </aside>
        </div>
      </div>
    </>
  );
}

function PreviewDetail({ id }: { id: number }) {
  const apiKey = useAppStore((s) => s.apiKey);
  const watchRegion = useAppStore((s) => s.watchRegion);
  const clearSelection = useAppStore((s) => s.clearSelection);
  const openPerson = useAppStore((s) => s.openPerson);
  const addMovie = useAppStore((s) => s.addMovie);
  const showToast = useAppStore((s) => s.showToast);
  const filterLibraryBy = useAppStore((s) => s.filterLibraryBy);

  const [details, setDetails] = useState<TmdbMovieDetails | null>(null);
  const [extras, setExtras] = useState<MovieExtras | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setDetails(null);
    setExtras(null);
    setError(null);
    setLoading(true);
    if (!apiKey) {
      setLoading(false);
      return;
    }
    getMovieDetails(id, apiKey)
      .then((d) => {
        if (!cancelled) setDetails(d);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Couldn't load this movie.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    getMovieExtras(id, apiKey, watchRegion)
      .then((e) => {
        if (!cancelled) setExtras(e);
      })
      .catch(() => {
        /* best-effort */
      });
    return () => {
      cancelled = true;
    };
  }, [id, apiKey, watchRegion]);

  const poster = tmdbImage(details?.poster_path, "w342");
  const backdrop = tmdbImage(details?.backdrop_path, "w780");

  async function handleAdd(status: WatchStatus) {
    if (!details) return;
    setAdding(true);
    try {
      await addMovie(details, status);
      showToast(
        status === "watched"
          ? `Marked "${details.title}" as watched`
          : `Added "${details.title}" to ${STATUS_LABELS[status]}`,
      );
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Could not add movie.", { tone: "error" });
    } finally {
      setAdding(false);
    }
  }

  return (
    <>
      <div className="relative h-44 sm:h-52 w-full bg-ink-800">
        {backdrop && (
          <img src={backdrop} alt="" className="h-full w-full object-cover opacity-45" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-ink-900 via-ink-900/50 to-transparent" />
        <div className="absolute left-3 top-3">
          <BackButton />
        </div>
        <div className="absolute right-3 top-3">
          <button onClick={clearSelection} aria-label="Close" className="icon-btn-glass">
            <CloseIcon width={18} height={18} />
          </button>
        </div>
      </div>

      <div className="px-4 pb-6 sm:px-6">
        {loading ? (
          <p className="pt-8 text-[13px] text-zinc-400">Loading movie...</p>
        ) : error ? (
          <p className="pt-8 text-[13px] text-rose-400">{error}</p>
        ) : !details ? (
          <p className="pt-8 text-[13px] text-zinc-400">
            {apiKey ? "No details found." : "Add your TMDB API key in Settings to view details."}
          </p>
        ) : (
          <>
            <MovieHeader
              title={details.title}
              poster={poster}
              releaseDate={details.release_date}
              runtime={details.runtime}
              director={details.director}
              genres={details.genres}
              extras={extras}
              onOpenPerson={openPerson}
              onFilterGenre={filterLibraryBy}
            />

            <div className="mt-6 grid grid-cols-1 md:grid-cols-[1fr_284px] gap-6 items-start">
              <div className="space-y-6 min-w-0">
                {details.overview && (
                  <section className="space-y-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-400">
                      Synopsis
                    </h3>
                    <p className="text-[14px] leading-relaxed text-zinc-300">{details.overview}</p>
                  </section>
                )}

                <CreditsSection
                  key={details.id}
                  castMembers={details.cast_members}
                  director={details.director}
                  extras={extras}
                  onOpenPerson={openPerson}
                />

                <CollectionSection currentId={details.id} extras={extras} />
              </div>

              <aside className="space-y-3.5">
                <div className="inset-panel p-4 space-y-2.5">
                  <div className="text-[12px] text-zinc-400">Not in your library yet</div>
                  <button
                    onClick={() => void handleAdd("to_watch")}
                    disabled={adding}
                    className="btn btn-primary btn-md w-full"
                  >
                    <PlusIcon width={15} height={15} strokeWidth={2.5} />
                    Add to watchlist
                  </button>
                  <button
                    onClick={() => void handleAdd("watched")}
                    disabled={adding}
                    className="btn btn-positive btn-md w-full"
                  >
                    <CheckIcon width={15} height={15} strokeWidth={2.5} />
                    Mark as watched
                  </button>
                </div>

                <ExtrasSidebarCard extras={extras} />
              </aside>
            </div>
          </>
        )}
      </div>
    </>
  );
}
