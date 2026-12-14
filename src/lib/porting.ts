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

/** Export a lossless JSON snapshot of the whole library. Returns movie count. */
export async function exportJsonBackup(movies: MovieView[]): Promise<number> {
  const payload = JSON.stringify(
    { version: 1, exportedAt: new Date().toISOString(), movies },
    null,
    2,
  );
  const blob = new Blob([payload], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "movie-tracker-backup.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return movies.length;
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

function normalizeStatus(raw: string, fallback: WatchStatus = "watched"): WatchStatus {
  if (!raw.trim()) return fallback;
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
  return Math.max(1, Math.min(10, Math.round(num * 2)));
}

function normalizeBool(raw: string): boolean {
  return /^(yes|true|1|y)$/i.test(raw.trim());
}

interface MergedImportItem {
  title: string;
  year: string;
  tmdbId: number | null;
  status: WatchStatus;
  rating: number | null;
  watchDates: string[];
  rewatch: number;
  favorite: boolean;
  platform: string | null;
  tags: string[];
  review: string | null;
  spoiler: boolean;
  notes: string | null;
}

function mergeCsvFiles(entries: { name: string; text: string }[]): {
  items: MergedImportItem[];
  skipped: number;
} {
  const byKey = new Map<string, MergedImportItem>();
  let skipped = 0;

  for (const file of entries) {
    const lowerName = file.name.toLowerCase();
    const isWatchlistFile = lowerName.includes("watchlist");
    const isDiaryOrReviews = lowerName.includes("diary") || lowerName.includes("review");
    const records = parseCsv(file.text);

    for (const rec of records) {
      const title = pick(rec, ["Title", "Name"]);
      if (!title) {
        skipped++;
        continue;
      }

      const year = pick(rec, ["Year"]);
      const idRaw = pick(rec, ["TMDB ID", "tmdb_id", "tmdbId"]);
      const tmdbId = idRaw && /^\d+$/.test(idRaw) ? parseInt(idRaw, 10) : null;
      const defaultStatus: WatchStatus = isWatchlistFile ? "to_watch" : "watched";
      const status = normalizeStatus(pick(rec, ["Status"]), defaultStatus);
      const rating = normalizeRating(pick(rec, ["Rating"]));

      // In watchlist.csv, "Date" is added-to-watchlist date, not a watch viewing date.
      const watchedDateCol = pick(rec, ["Watched Date"]);
      const genericDateCol = isWatchlistFile ? "" : pick(rec, ["Date"]);
      const singleDate = watchedDateCol || genericDateCol || null;
      const watchDatesRaw = pick(rec, ["Watch Dates"]);
      const rowDates = watchDatesRaw
        ? watchDatesRaw
            .split(/[;,]/)
            .map((d) => d.trim())
            .filter(Boolean)
        : singleDate
          ? [singleDate]
          : [];

      const rewatchRaw = pick(rec, ["Rewatches", "Rewatch"]);
      const rowRewatch = /^\d+$/.test(rewatchRaw)
        ? parseInt(rewatchRaw, 10)
        : /yes|true/i.test(rewatchRaw)
          ? 1
          : 0;
      const favorite = normalizeBool(pick(rec, ["Favorite", "Favourite"]));
      const platform = pick(rec, ["Platform"]) || null;
      const tagsRaw = pick(rec, ["Tags"]);
      const rowTags = tagsRaw
        ? tagsRaw
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean)
        : [];
      // Letterboxd reviews.csv stores full review body in "Review" column.
      const reviewCol = pick(rec, ["Review"]) || null;
      const notesCol = pick(rec, ["Notes"]) || null;
      const review = isDiaryOrReviews && reviewCol && reviewCol.length > 140 ? null : reviewCol;
      const notes = notesCol ?? (isDiaryOrReviews && reviewCol && reviewCol.length > 140 ? reviewCol : null);
      const spoiler = normalizeBool(pick(rec, ["Spoiler"]));

      const key =
        tmdbId != null
          ? `id:${tmdbId}`
          : `title:${title.trim().toLowerCase()}::${year.trim()}`;

      const existing = byKey.get(key);
      if (!existing) {
        byKey.set(key, {
          title,
          year,
          tmdbId,
          status,
          rating,
          watchDates: [...new Set(rowDates)],
          rewatch: rowRewatch,
          favorite,
          platform,
          tags: [...new Set(rowTags)],
          review,
          spoiler,
          notes,
        });
      } else {
        if (existing.status === "to_watch" && status !== "to_watch") {
          existing.status = status;
        }
        if (rating != null) existing.rating = rating;
        if (rowDates.length > 0) {
          existing.watchDates = [...new Set([...existing.watchDates, ...rowDates])];
        }
        existing.rewatch = Math.max(
          existing.rewatch,
          rowRewatch,
          existing.watchDates.length > 1 ? existing.watchDates.length - 1 : 0,
        );
        existing.favorite = existing.favorite || favorite;
        if (platform && !existing.platform) existing.platform = platform;
        if (rowTags.length > 0) {
          existing.tags = [...new Set([...existing.tags, ...rowTags])];
        }
        if (review && !existing.review) existing.review = review;
        if (notes && !existing.notes) existing.notes = notes;
        existing.spoiler = existing.spoiler || spoiler;
      }
    }
  }

  return { items: [...byKey.values()], skipped };
}

function normalizeBackupMovie(raw: unknown): MovieView | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.tmdb_id !== "number" || typeof r.title !== "string" || !r.title.trim()) {
    return null;
  }
  const now = new Date().toISOString();
  const strOrNull = (v: unknown) => (typeof v === "string" ? v : null);
  const numOrNull = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const strArray = (v: unknown) =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

  const statusRaw = typeof r.status === "string" ? r.status : "watched";
  const status: WatchStatus =
    statusRaw === "to_watch" ||
    statusRaw === "watching" ||
    statusRaw === "watched" ||
    statusRaw === "dropped"
      ? statusRaw
      : "watched";

  return {
    tmdb_id: r.tmdb_id,
    title: r.title,
    poster_path: strOrNull(r.poster_path),
    backdrop_path: strOrNull(r.backdrop_path),
    release_date: strOrNull(r.release_date),
    overview: strOrNull(r.overview),
    runtime: numOrNull(r.runtime),
    genres: strArray(r.genres),
    cast_members: strArray(r.cast_members),
    director: strOrNull(r.director),
    status,
    rating: numOrNull(r.rating),
    watch_date: strOrNull(r.watch_date),
    watch_dates: strArray(r.watch_dates),
    notes: strOrNull(r.notes),
    review: strOrNull(r.review),
    spoiler: r.spoiler === 1 ? 1 : 0,
    rewatch_count: typeof r.rewatch_count === "number" ? r.rewatch_count : 0,
    platform: strOrNull(r.platform),
    tags: strArray(r.tags),
    favorite: r.favorite === 1 ? 1 : 0,
    poster_cache: strOrNull(r.poster_cache),
    created_at: typeof r.created_at === "string" ? r.created_at : now,
    updated_at: typeof r.updated_at === "string" ? r.updated_at : now,
  };
}

/**
 * Import one or more CSV files (Movie Tracker export or multiple Letterboxd CSVs)
 * or lossless Movie Tracker JSON backup files (restored instantly without TMDB).
 */
export async function importLibrary(
  files: File | File[],
  apiKey: string | null,
  onProgress: (p: ImportProgress) => void,
): Promise<ImportSummary> {
  const fileList = Array.isArray(files) ? files : [files];
  const texts = await Promise.all(
    fileList.map(async (f) => ({ name: f.name, text: await f.text() })),
  );

  const jsonTexts = texts.filter(
    (t) => t.name.toLowerCase().endsWith(".json") || /^[\s]*[{[]/.test(t.text),
  );
  const csvTexts = texts.filter((t) => !jsonTexts.includes(t));

  if (csvTexts.length > 0 && !apiKey) {
    throw new Error("A TMDB API key isn't configured, so CSV titles can't be matched.");
  }

  let imported = 0;
  let skipped = 0;
  let failed = 0;

  const jsonMovies: MovieView[] = [];
  for (const jt of jsonTexts) {
    try {
      const parsed = JSON.parse(jt.text) as unknown;
      const list = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === "object" && Array.isArray((parsed as { movies?: unknown[] }).movies)
          ? (parsed as { movies: unknown[] }).movies
          : [];
      for (const item of list) {
        const mv = normalizeBackupMovie(item);
        if (mv) jsonMovies.push(mv);
        else skipped++;
      }
    } catch {
      failed++;
    }
  }

  const { items, skipped: csvSkipped } = csvTexts.length
    ? mergeCsvFiles(csvTexts)
    : { items: [], skipped: 0 };
  skipped += csvSkipped;

  const total = jsonMovies.length + items.length;
  let done = 0;

  for (const mv of jsonMovies) {
    onProgress({ done: done++, total, current: mv.title });
    try {
      await db.restoreMovie(mv);
      imported++;
    } catch {
      failed++;
    }
  }

  for (const item of items) {
    onProgress({ done: done++, total, current: item.title });

    try {
      let tmdbId = item.tmdbId;

      if (tmdbId == null && apiKey) {
        const results = await searchMovies(item.title, apiKey);
        if (results.length === 0) {
          failed++;
          continue;
        }
        const yearMatch = item.year
          ? results.find((r) => r.release_date?.slice(0, 4) === item.year)
          : undefined;
        tmdbId = (yearMatch ?? results[0]).id;
      }

      if (tmdbId == null || !apiKey) {
        failed++;
        continue;
      }

      const details = await getMovieDetails(tmdbId, apiKey);
      await db.addMovie(details, item.status);
      if (item.rating != null) await db.updateRating(tmdbId, item.rating);
      if (item.watchDates.length) await db.updateWatchDates(tmdbId, item.watchDates);
      if (item.rewatch > 0) await db.updateRewatchCount(tmdbId, item.rewatch);
      if (item.favorite) await db.updateFavorite(tmdbId, true);
      if (item.platform) await db.updatePlatform(tmdbId, item.platform);
      if (item.tags.length) await db.updateTags(tmdbId, item.tags);
      if (item.review) await db.updateReview(tmdbId, item.review);
      if (item.spoiler) await db.updateSpoiler(tmdbId, true);
      if (item.notes) await db.updateNotes(tmdbId, item.notes);
      imported++;
    } catch {
      failed++;
    }
  }

  onProgress({ done: total, total, current: "" });
  return { imported, skipped, failed };
}
