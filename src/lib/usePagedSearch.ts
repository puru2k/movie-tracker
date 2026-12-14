import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAppStore } from "../store/useAppStore";
import type { TmdbSearchResult } from "../types";

interface PagedResults {
  results: TmdbSearchResult[];
  page: number;
  totalPages: number;
}

/** Shared React Query + "Load more" pagination hook for TMDB search modals. */
export function usePagedSearch(
  queryKey: readonly unknown[],
  enabled: boolean,
  fetchPage: (page: number) => Promise<PagedResults>,
  staleTime: number,
) {
  const showToast = useAppStore((s) => s.showToast);
  const [extraPages, setExtraPages] = useState<TmdbSearchResult[]>([]);
  const [loadedPage, setLoadedPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);

  const keySig = JSON.stringify(queryKey);
  useEffect(() => {
    setExtraPages([]);
    setLoadedPage(1);
  }, [keySig]);

  const query = useQuery({
    queryKey,
    queryFn: () => fetchPage(1),
    enabled,
    staleTime,
  });

  const results = useMemo(() => {
    const first = query.data?.results ?? [];
    if (extraPages.length === 0) return first;
    const seen = new Set(first.map((r) => r.id));
    return [...first, ...extraPages.filter((r) => !seen.has(r.id))];
  }, [query.data, extraPages]);

  const totalPages = query.data?.totalPages ?? 1;

  async function loadMore() {
    if (loadingMore || loadedPage >= totalPages) return;
    const next = loadedPage + 1;
    setLoadingMore(true);
    try {
      const res = await fetchPage(next);
      setExtraPages((prev) => [...prev, ...res.results]);
      setLoadedPage(next);
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Couldn't load more results.", { tone: "error" });
    } finally {
      setLoadingMore(false);
    }
  }

  return {
    ...query,
    results,
    hasMore: loadedPage < totalPages,
    loadingMore,
    loadMore,
  };
}
