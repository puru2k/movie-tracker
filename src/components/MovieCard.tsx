import type { MovieView } from "../types";
import { releaseYear } from "../lib/format";
import { buildHref, handleLinkClick } from "../lib/routes";
import { posterSrc } from "../lib/tmdb";
import { FilmIcon, StarIcon, HeartIcon } from "./Icons";

interface MovieCardProps {
  movie: MovieView;
  onClick: () => void;
}

export function MovieCard({ movie, onClick }: MovieCardProps) {
  const poster = posterSrc(movie, "w342");

  return (
    <a
      href={buildHref({ movieId: movie.tmdb_id })}
      onClick={(e) => handleLinkClick(e, onClick)}
      className="group flex w-full flex-col text-left no-underline focus:outline-none"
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
  );
}
