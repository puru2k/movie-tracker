import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAppStore } from "../store/useAppStore";
import { getRecommendations } from "../lib/tmdb";
import type { WatchStatus } from "../types";
import { PosterAddCard } from "./PosterAddCard";
import { HeartIcon, SparkIcon } from "./Icons";

export function RecommendationsView() {
  const apiKey = useAppStore((s) => s.apiKey);
  const movies = useAppStore((s) => s.movies);
  const addMovieById = useAppStore((s) => s.addMovieById);
  const selectMovie = useAppStore((s) => s.selectMovie);
  const openSettings = useAppStore((s) => s.openSettings);

  const [addingId, setAddingId] = useState<number | null>(null);
  const savedIds = useMemo(() => new Set(movies.map((m) => m.tmdb_id)), [movies]);

  const { seeds, seedTitles } = useMemo(() => {
    const candidates = movies
      .filter((m) => m.status === "watched" || m.favorite === 1)
      .map((m) => {
        let weight = m.rating != null ? m.rating / 2 : 3;
        if (m.favorite === 1) weight += 1.5;
        weight += Math.min(m.watch_dates.length, 3) * 0.25;
        return { id: m.tmdb_id, title: m.title, weight };
      })
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 8);
    return {
      seeds: candidates.map(({ id, weight }) => ({ id, weight })),
      seedTitles: candidates.slice(0, 3).map((c) => c.title),
    };
  }, [movies]);

  const seedKey = seeds.map((s) => s.id).join(",");

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["recommendations", seedKey],
    queryFn: () => getRecommendations(seeds, apiKey!, savedIds),
    enabled: Boolean(apiKey) && seeds.length > 0,
    staleTime: 15 * 60_000,
  });

  async function handleAdd(id: number, status: WatchStatus) {
    setAddingId(id);
    try {
      await addMovieById(id, status);
    } finally {
      setAddingId(null);
    }
  }

  if (!apiKey) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 py-16 text-center">
        <p className="text-[13px] text-zinc-400">Add your TMDB API key to get recommendations.</p>
        <button onClick={openSettings} className="btn btn-primary btn-sm">
          Open Settings
        </button>
      </div>
    );
  }

  if (seeds.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 py-16 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-ink-900 text-zinc-400 ring-1 ring-white/[0.08]">
          <HeartIcon width={22} height={22} />
        </span>
        <p className="text-[14px] font-semibold text-zinc-100">No recommendations yet</p>
        <p className="max-w-sm text-[12.5px] text-zinc-500">
          Mark a few films as watched, rate them, or add favorites — we'll suggest films tailored
          to your taste.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3.5 rounded-xl bg-ink-900 p-4 ring-1 ring-white/[0.08]">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent ring-1 ring-accent/25">
          <SparkIcon width={16} height={16} />
        </span>
        <div className="min-w-0">
          <h2 className="text-[14px] font-semibold text-zinc-100">Picked for you</h2>
          <p className="text-[12px] text-zinc-400">
            {seedTitles.length > 0
              ? `Because you enjoyed ${seedTitles.join(", ")} and more.`
              : "Based on the films in your library."}
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <div className="aspect-[2/3] w-full rounded-lg skeleton" />
              <div className="h-3 w-4/5 rounded skeleton" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <p className="text-[13px] text-rose-400">
          {error instanceof Error ? error.message : "Couldn't load recommendations."}
        </p>
      ) : (data?.length ?? 0) === 0 ? (
        <p className="text-[13px] text-zinc-500">
          No fresh suggestions right now — try watching and rating a few more films.
        </p>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-4">
          {(data ?? []).map((m) => (
            <PosterAddCard
              key={m.id}
              movie={m}
              saved={savedIds.has(m.id)}
              busy={addingId === m.id}
              onAdd={() => void handleAdd(m.id, "to_watch")}
              onMarkWatched={() => void handleAdd(m.id, "watched")}
              onOpen={() => selectMovie(m.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
