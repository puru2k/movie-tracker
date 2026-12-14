import { parseCsv, toCsv } from "./csv";
import { getMovieDetails, searchMovies } from "./tmdb";
import * as db from "./repo";
import type { MovieView, WatchStatus } from "../types";

const EXPORT_HEADERS = [
  "Title",
  "Year",
  "Status",
  "Rating",
  "Watched Date",
  "Watch Dates",
  "Rewatches",
  "Favorite",
  "Platform",
  "Tags",
  "Review",
  "Spoiler",
  "Notes",
  "TMDB ID",
];

function statusLabel(status: WatchStatus): string {
  switch (status) {
    case "to_watch":
      return "To Watch";
    case "watching":
      return "Watching";
    case "dropped":
      return "Dropped";
    case "watched":
    default:
      return "Watched";
  }
}

/** Export the whole library to a CSV file (browser download). Returns row count. */
export async function exportLibrary(movies: MovieView[]): Promise<number> {
  const rows = movies.map((m) => ({
    Title: m.title,
    Year: m.release_date ? m.release_date.slice(0, 4) : "",
    Status: statusLabel(m.status),
    Rating: m.rating != null ? (m.rating / 2).toString() : "",
    "Watched Date": m.watch_date ?? m.watch_dates[m.watch_dates.length - 1] ?? "",
    "Watch Dates": m.watch_dates.join("; "),
    Rewatches: m.rewatch_count,
    Favorite: m.favorite === 1 ? "Yes" : "",
    Platform: m.platform ?? "",
    Tags: m.tags.join(", "),
    Review: m.review ?? "",
    Spoiler: m.spoiler === 1 ? "Yes" : "",
    Notes: m.notes ?? "",
    "TMDB ID": m.tmdb_id,
  }));

  const csv = toCsv(EXPORT_HEADERS, rows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "movie-tracker-export.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return rows.length;
}

export interface ImportProgress {
  done: number;
  total: number;
  current: string;
}

interface ImportSummary {
  imported: number;
  skipped: number;
  failed: number;
  cancelled?: boolean;
}

function pick(record: Record<string, string>, names: string[]): string {
  const lowered: Record<string, string> = {};
  for (const [k, v] of Object.entries(record)) lowered[k.toLowerCase()] = v;
  for (const n of names) {
    const v = lowered[n.toLowerCase()];
    if (v != null && v !== "") return v;
  }
  return "";
}

function normalizeStatus(raw: string): WatchStatus {
  const s = raw.toLowerCase().replace(/[\s_-]/g, "");
  if (s === "towatch" || s === "watchlist" || s === "planned") return "to_watch";
  if (s === "watching" || s === "inprogress") return "watching";
  if (s === "dropped" || s === "abandoned") return "dropped";
  return "watched";
}

function normalizeRating(raw: string): number | null {
  if (!raw) return null;
  const num = parseFloat(raw);
  if (!Number.isFinite(num) || num <= 0) return null;
  // Letterboxd and our export both use a 0-5 scale; store as 0-10 half-steps.
  return Math.max(1, Math.min(10, Math.round(num * 2)));
}

function normalizeBool(raw: string): boolean {
  return /^(yes|true|1|y)$/i.test(raw.trim());
}

/**
 * Import a CSV file (our own export format or a Letterboxd export). For each
 * row we resolve the film on TMDB (by id if present, else by title/year
 * search), fetch full metadata, and add it to the library.
 */
export async function importLibrary(
  file: File,
  apiKey: string,
  onProgress: (p: ImportProgress) => void,
): Promise<ImportSummary> {
  const text = await file.text();
  const records = parseCsv(text);

  let imported = 0;
  let skipped = 0;
  let failed = 0;

  for (let i = 0; i < records.length; i++) {
    const rec = records[i];
    const title = pick(rec, ["Title", "Name"]);
    onProgress({ done: i, total: records.length, current: title || "(untitled)" });

    if (!title) {
      skipped++;
      continue;
    }

    const year = pick(rec, ["Year"]);
    const idRaw = pick(rec, ["TMDB ID", "tmdb_id", "tmdbId"]);
    const status = normalizeStatus(pick(rec, ["Status"]));
    const rating = normalizeRating(pick(rec, ["Rating"]));
    const watchDate = pick(rec, ["Watched Date", "Date"]) || null;
    const watchDatesRaw = pick(rec, ["Watch Dates"]);
    const watchDates = watchDatesRaw
      ? watchDatesRaw
          .split(/[;,]/)
          .map((d) => d.trim())
          .filter(Boolean)
      : watchDate
        ? [watchDate]
        : [];
    const rewatchRaw = pick(rec, ["Rewatches", "Rewatch"]);
    const rewatch = /^\d+$/.test(rewatchRaw)
      ? parseInt(rewatchRaw, 10)
      : /yes|true/i.test(rewatchRaw)
        ? 1
        : 0;
    const favorite = normalizeBool(pick(rec, ["Favorite", "Favourite"]));
    const platform = pick(rec, ["Platform"]) || null;
    const tagsRaw = pick(rec, ["Tags"]);
    const tags = tagsRaw
      ? tagsRaw
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
      : [];
    const review = pick(rec, ["Review"]) || null;
    const spoiler = normalizeBool(pick(rec, ["Spoiler"]));
    const notes = pick(rec, ["Notes"]) || (!review ? null : null);

    try {
      let tmdbId: number | null = idRaw && /^\d+$/.test(idRaw) ? parseInt(idRaw, 10) : null;

      if (tmdbId == null) {
        const results = await searchMovies(title, apiKey);
        if (results.length === 0) {
          failed++;
          continue;
        }
        const yearMatch = year
          ? results.find((r) => r.release_date?.slice(0, 4) === year)
          : undefined;
        tmdbId = (yearMatch ?? results[0]).id;
      }

      const details = await getMovieDetails(tmdbId, apiKey);
      await db.addMovie(details, status);
      if (rating != null) await db.updateRating(tmdbId, rating);
      if (watchDates.length) await db.updateWatchDates(tmdbId, watchDates);
      else if (watchDate) await db.updateWatchDate(tmdbId, watchDate);
      if (rewatch > 0) await db.updateRewatchCount(tmdbId, rewatch);
      if (favorite) await db.updateFavorite(tmdbId, true);
      if (platform) await db.updatePlatform(tmdbId, platform);
      if (tags.length) await db.updateTags(tmdbId, tags);
      if (review) await db.updateReview(tmdbId, review);
      if (spoiler) await db.updateSpoiler(tmdbId, true);
      if (notes) await db.updateNotes(tmdbId, notes);
      imported++;
    } catch {
      failed++;
    }
  }

  onProgress({ done: records.length, total: records.length, current: "" });
  return { imported, skipped, failed };
}
