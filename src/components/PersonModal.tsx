import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAppStore } from "../store/useAppStore";
import { getPersonFilmography, tmdbImage } from "../lib/tmdb";
import type { TmdbSearchResult, WatchStatus } from "../types";
import { ChevronLeftIcon, CloseIcon, FilmIcon } from "./Icons";
import { PosterAddCard } from "./PosterAddCard";

function FilmGrid({
  title,
  films,
  savedIds,
  busyId,
  onAdd,
  onMarkWatched,
  onOpen,
}: {
  title: string;
  films: TmdbSearchResult[];
  savedIds: Set<number>;
  busyId: number | null;
  onAdd: (id: number) => void;
  onMarkWatched: (id: number) => void;
  onOpen: (id: number) => void;
}) {
  if (films.length === 0) return null;
  return (
    <section>
      <h3 className="mb-2.5 text-[13px] font-semibold text-zinc-100">
        {title} <span className="tabular-nums text-zinc-500">· {films.length}</span>
      </h3>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(106px,1fr))] gap-3.5">
        {films.map((m) => (
          <PosterAddCard
            key={m.id}
            movie={m}
            saved={savedIds.has(m.id)}
            busy={busyId === m.id}
            onAdd={() => onAdd(m.id)}
            onMarkWatched={() => onMarkWatched(m.id)}
            onOpen={() => onOpen(m.id)}
          />
        ))}
      </div>
    </section>
  );
}

export function PersonModal() {
  const person = useAppStore((s) => s.person);
  const closePerson = useAppStore((s) => s.closePerson);
  const navBack = useAppStore((s) => s.navBack);
  const canBack = useAppStore((s) => s.navStack.length > 1);
  const apiKey = useAppStore((s) => s.apiKey);
  const movies = useAppStore((s) => s.movies);
  const addMovieById = useAppStore((s) => s.addMovieById);
  const selectMovie = useAppStore((s) => s.selectMovie);

  const [busyId, setBusyId] = useState<number | null>(null);
  const savedIds = useMemo(() => new Set(movies.map((m) => m.tmdb_id)), [movies]);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["person", person?.name],
    queryFn: () => getPersonFilmography(person!.name, apiKey!),
    enabled: Boolean(person && apiKey),
    staleTime: 30 * 60_000,
  });

  if (!person) return null;

  async function handleAdd(id: number, status: WatchStatus) {
    setBusyId(id);
    try {
      await addMovieById(id, status);
    } finally {
      setBusyId(null);
    }
  }

  const roleLabel = person.role === "director" ? "Director" : "Actor";
  const directedFirst = person.role === "director";

  return (
    <div className="overlay items-start justify-center overflow-y-auto" onMouseDown={closePerson}>
      <div className="modal my-[4vh] max-w-3xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-white/[0.08] px-5 py-4 sm:px-6">
          {canBack && (
            <button
              onClick={navBack}
              title="Back"
              aria-label="Back"
              className="btn btn-secondary -ml-1 h-8 w-8 shrink-0 p-0"
            >
              <ChevronLeftIcon width={18} height={18} />
            </button>
          )}
          <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full bg-ink-800 ring-1 ring-white/15">
            {data?.profile_path ? (
              <img
                src={tmdbImage(data.profile_path, "w185")!}
                alt={data.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-zinc-500">
                <FilmIcon width={18} height={18} />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[16px] font-semibold text-zinc-100">
              {data?.name ?? person.name}
            </h2>
            <p className="text-[12px] text-zinc-500">Filmography · {roleLabel}</p>
          </div>
          <button
            onClick={closePerson}
            aria-label="Close"
            className="btn btn-secondary h-8 w-8 shrink-0 p-0"
          >
            <CloseIcon width={18} height={18} />
          </button>
        </div>

        <div className="max-h-[70vh] space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
          {!apiKey ? (
            <p className="text-[13px] text-zinc-400">
              Add your TMDB API key in Settings to browse filmographies.
            </p>
          ) : isLoading ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(106px,1fr))] gap-3.5">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="space-y-2">
                  <div className="aspect-[2/3] w-full rounded-lg skeleton" />
                  <div className="h-3 w-4/5 rounded skeleton" />
                </div>
              ))}
            </div>
          ) : isError ? (
            <p className="text-[13px] text-rose-400">
              {error instanceof Error ? error.message : "Couldn't load this person."}
            </p>
          ) : !data ? (
            <p className="text-[13px] text-zinc-500">No TMDB match found for “{person.name}”.</p>
          ) : (
            <>
              {directedFirst ? (
                <>
                  <FilmGrid
                    title="Directed"
                    films={data.directed}
                    savedIds={savedIds}
                    busyId={busyId}
                    onAdd={(id) => void handleAdd(id, "to_watch")}
                    onMarkWatched={(id) => void handleAdd(id, "watched")}
                    onOpen={selectMovie}
                  />
                  <FilmGrid
                    title="Also appeared in"
                    films={data.acted}
                    savedIds={savedIds}
                    busyId={busyId}
                    onAdd={(id) => void handleAdd(id, "to_watch")}
                    onMarkWatched={(id) => void handleAdd(id, "watched")}
                    onOpen={selectMovie}
                  />
                </>
              ) : (
                <>
                  <FilmGrid
                    title="Acted in"
                    films={data.acted}
                    savedIds={savedIds}
                    busyId={busyId}
                    onAdd={(id) => void handleAdd(id, "to_watch")}
                    onMarkWatched={(id) => void handleAdd(id, "watched")}
                    onOpen={selectMovie}
                  />
                  <FilmGrid
                    title="Directed"
                    films={data.directed}
                    savedIds={savedIds}
                    busyId={busyId}
                    onAdd={(id) => void handleAdd(id, "to_watch")}
                    onMarkWatched={(id) => void handleAdd(id, "watched")}
                    onOpen={selectMovie}
                  />
                </>
              )}
              {data.directed.length === 0 && data.acted.length === 0 && (
                <p className="text-[13px] text-zinc-500">No films found for this person.</p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
