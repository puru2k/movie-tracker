import type { MovieView } from "../types";
import { isoToday, releaseYear } from "../lib/format";
import { buildHref, handleLinkClick } from "../lib/routes";
import { posterSrc } from "../lib/tmdb";
import { useAppStore } from "../store/useAppStore";
import { CheckIcon, FilmIcon, HeartIcon, StarIcon } from "./Icons";

interface MovieCardProps {
  movie: MovieView;
  onClick: () => void;
  hideActions?: boolean;
}

export function MovieCard({ movie, onClick, hideActions = false }: MovieCardProps) {
  const poster = posterSrc(movie, "w342");
  const setStatus = useAppStore((s) => s.setStatus);
  const setWatchDates = useAppStore((s) => s.setWatchDates);
  const setFavorite = useAppStore((s) => s.setFavorite);
  const showToast = useAppStore((s) => s.showToast);

  const handleMarkWatched = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    void (async () => {
      await setStatus(movie.tmdb_id, "watched");
      if (movie.watch_dates.length === 0) {
        await setWatchDates(movie.tmdb_id, [isoToday()]);
      }
      showToast(`Marked “${movie.title}” as watched`);
    })();
  };

  const handleToggleFavorite = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const next = movie.favorite !== 1;
    void setFavorite(movie.tmdb_id, next);
  };

  return (
    <div className="group relative flex w-full flex-col text-left">
      <a
        href={buildHref({ movieId: movie.tmdb_id })}
        onClick={(e) => handleLinkClick(e, onClick)}
        className="block no-underline focus:outline-none"
      >
        <div className="poster group-focus-visible:ring-2 group-focus-visible:ring-white/60">
          {poster ? (
            <img src={poster} alt={movie.title} loading="lazy" />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-zinc-500">
              <FilmIcon width={30} height={30} />
              <span className="text-center text-[11px] text-zinc-500">No poster</span>
            </div>
          )}

          {movie.rating != null && (
            <div className="badge-glass pointer-events-none absolute right-1.5 top-1.5 text-accent">
              <StarIcon width={11} height={11} />
              {(movie.rating / 2).toFixed(1)}
            </div>
          )}

          <div className="pointer-events-none absolute left-1.5 top-1.5 flex flex-col items-start gap-1">
            {movie.favorite === 1 && (
              <div className="badge-glass p-1 text-rose-500">
                <HeartIcon width={11} height={11} fill="currentColor" />
              </div>
            )}
            {movie.rewatch_count > 0 && (
              <div className="badge-glass text-[10px] text-zinc-100">
                {movie.rewatch_count + 1}× seen
              </div>
            )}
          </div>

          {movie.platform && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent px-2.5 pb-2 pt-8">
              <span className="line-clamp-1 text-[11px] font-medium text-zinc-100">
                {movie.platform}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-0.5 px-0.5 pt-2">
          <span className="line-clamp-1 text-[13px] font-medium text-zinc-200 transition-colors group-hover:text-white">
            {movie.title}
          </span>
          <span className="text-[11px] tabular-nums text-zinc-500">
            {releaseYear(movie.release_date, "—")}
          </span>
        </div>
      </a>

      {!hideActions && (
        <div
          className="hover-actions absolute right-1.5 top-1.5 z-10 flex items-center gap-1"
          onMouseDown={(e) => e.stopPropagation()}
        >
          {movie.status !== "watched" && (
            <button
              type="button"
              onClick={handleMarkWatched}
              title="Mark as watched"
              aria-label={`Mark ${movie.title} as watched`}
              className="icon-btn-glass text-emerald-400 hover:text-emerald-300"
            >
              <CheckIcon width={13} height={13} strokeWidth={2.5} />
            </button>
          )}
          <button
            type="button"
            onClick={handleToggleFavorite}
            title={movie.favorite === 1 ? "Remove from favorites" : "Add to favorites"}
            aria-label={movie.favorite === 1 ? `Unfavorite ${movie.title}` : `Favorite ${movie.title}`}
            className={`icon-btn-glass ${
              movie.favorite === 1 ? "text-rose-500 hover:text-rose-400" : "hover:text-rose-400"
            }`}
          >
            <HeartIcon width={13} height={13} fill={movie.favorite === 1 ? "currentColor" : "none"} />
          </button>
        </div>
      )}
    </div>
  );
}
