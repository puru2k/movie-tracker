import { tmdbImage } from "../lib/tmdb";
import { buildHref, handleLinkClick } from "../lib/routes";
import type { TmdbSearchResult } from "../types";
import { CheckIcon, FilmIcon, PlusIcon, StarIcon } from "./Icons";

/** A poster tile with independent preview link and quick-add buttons. */
export function PosterAddCard({
  movie,
  saved,
  busy,
  onAdd,
  onMarkWatched,
  onOpen,
  className = "w-full",
}: {
  movie: TmdbSearchResult;
  saved: boolean;
  busy: boolean;
  onAdd: () => void;
  onMarkWatched: () => void;
  onOpen: () => void;
  className?: string;
}) {
  const poster = tmdbImage(movie.poster_path, "w342");
  const movieHref = buildHref({ movieId: movie.id });

  return (
    <div className={`group ${className}`}>
      <div className="poster">
        <a
          href={movieHref}
          onClick={(e) => handleLinkClick(e, onOpen)}
          aria-label={`View ${movie.title}`}
          className="block h-full w-full cursor-pointer text-left no-underline focus:outline-none"
        >
          {poster ? (
            <img src={poster} alt={movie.title} loading="lazy" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-ink-600">
              <FilmIcon width={24} height={24} />
            </div>
          )}
        </a>

        {movie.vote_average != null && movie.vote_average > 0 && (
          <div className="badge-glass pointer-events-none absolute right-1.5 top-1.5 text-accent">
            <StarIcon width={9} height={9} />
            {movie.vote_average.toFixed(1)}
          </div>
        )}

        {saved ? (
          <div className="pointer-events-none absolute left-1.5 top-1.5 flex items-center gap-1 rounded bg-emerald-600/95 px-1.5 py-0.5 text-[9.5px] font-semibold text-white">
            <CheckIcon width={10} height={10} /> Saved
          </div>
        ) : (
          <div
            className={`hover-actions absolute bottom-1.5 right-1.5 z-10 flex flex-col gap-1.5 ${
              busy ? "!opacity-100" : ""
            }`}
          >
            <button
              type="button"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onMarkWatched();
              }}
              disabled={busy}
              title="Mark as watched"
              aria-label={`Mark ${movie.title} as watched`}
              className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-600 text-white shadow-md transition hover:bg-emerald-500 active:scale-95 disabled:opacity-60"
            >
              <CheckIcon width={14} height={14} strokeWidth={2.5} />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onAdd();
              }}
              disabled={busy}
              title="Add to watchlist"
              aria-label={`Add ${movie.title} to watchlist`}
              className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-100 text-zinc-950 shadow-md transition hover:bg-white active:scale-95 disabled:opacity-60"
            >
              <PlusIcon width={15} height={15} strokeWidth={2.5} />
            </button>
          </div>
        )}
      </div>

      <a
        href={movieHref}
        onClick={(e) => handleLinkClick(e, onOpen)}
        className="mt-1.5 block w-full text-left no-underline focus:outline-none"
      >
        <div className="line-clamp-1 text-[12.5px] font-medium text-zinc-200 transition-colors group-hover:text-white">
          {movie.title}
        </div>
        <div className="text-[11px] tabular-nums text-zinc-500">
          {movie.release_date ? movie.release_date.slice(0, 4) : "—"}
        </div>
      </a>
    </div>
  );
}
