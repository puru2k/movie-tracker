import type { MovieView } from "../types";
import { STATUS_LABELS } from "../types";
import { releaseYear, runtimeLabel } from "../lib/format";
import { buildHref, handleLinkClick } from "../lib/routes";
import { posterSrc } from "../lib/tmdb";
import { FilmIcon, StarIcon, HeartIcon } from "./Icons";

/** A compact horizontal library row for the list layout. */
export function MovieListItem({ movie, onClick }: { movie: MovieView; onClick: () => void }) {
  const poster = posterSrc(movie, "w185");
  const runtime = runtimeLabel(movie.runtime);
  return (
    <a
      href={buildHref({ movieId: movie.tmdb_id })}
      onClick={(e) => handleLinkClick(e, onClick)}
      className="group flex w-full items-center gap-3.5 rounded-lg bg-ink-900 p-2.5 text-left no-underline ring-1 ring-white/[0.07] transition hover:bg-ink-850 hover:ring-white/[0.14]"
    >
      <div className="h-[66px] w-11 shrink-0 overflow-hidden rounded-md bg-ink-800">
        {poster ? (
          <img src={poster} alt={movie.title} loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-zinc-500">
            <FilmIcon width={18} height={18} />
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-[14px] font-medium text-zinc-100">{movie.title}</span>
          {movie.favorite === 1 && (
            <HeartIcon width={12} height={12} className="shrink-0 text-rose-500" fill="currentColor" />
          )}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-zinc-400">
          <span>{releaseYear(movie.release_date, "—")}</span>
          {runtime && (
            <>
              <span>·</span>
              <span>{runtime}</span>
            </>
          )}
          {movie.director && (
            <>
              <span>·</span>
              <span className="truncate">Dir. {movie.director}</span>
            </>
          )}
          {movie.platform && (
            <>
              <span>·</span>
              <span className="truncate">{movie.platform}</span>
            </>
          )}
        </div>
        {movie.genres.length > 0 && (
          <div className="mt-1 truncate text-[11px] text-zinc-500">
            {movie.genres.slice(0, 3).join(" · ")}
          </div>
        )}
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1 pr-1">
        {movie.rating != null ? (
          <span className="flex items-center gap-1 text-[12px] font-semibold tabular-nums text-accent">
            <StarIcon width={12} height={12} />
            {(movie.rating / 2).toFixed(1)}
          </span>
        ) : (
          <span className="text-[11px] text-zinc-500">Not rated</span>
        )}
        <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium text-zinc-300 ring-1 ring-inset ring-white/[0.06]">
          {STATUS_LABELS[movie.status]}
        </span>
      </div>
    </a>
  );
}
