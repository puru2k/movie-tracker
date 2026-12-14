import { useMemo, useState } from "react";
import { useAppStore } from "../store/useAppStore";
import { computeInsights, type Count, type StatsRange } from "../lib/stats";
import { buildHref, handleLinkClick } from "../lib/routes";
import { isoToday } from "../lib/format";
import { posterSrc, TMDB_GENRES } from "../lib/tmdb";
import type { MovieView } from "../types";
import { ChartIcon, CloseIcon, FilmIcon, SparkIcon, StarIcon } from "./Icons";
import { AchievementsPanel } from "./AchievementsPanel";
import { WatchHeatmap } from "./WatchHeatmap";

const PIE_COLORS = [
  "#f4f4f5",
  "#f5c518",
  "#34d399",
  "#a1a1aa",
  "#fb7185",
  "#38bdf8",
  "#a78bfa",
  "#71717a",
];

const RANGE_LABELS: Record<StatsRange, string> = {
  all: "All time",
  year: "This year",
  month: "This month",
};

function formatWatchTime(minutes: number): { value: string; sub: string } {
  if (minutes <= 0) return { value: "0h", sub: "No runtime logged" };
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const days = (minutes / 60 / 24).toFixed(1);
  return {
    value: hours >= 1 ? `${hours}h ${mins}m` : `${mins}m`,
    sub: hours >= 24 ? `${days} days total` : "of cinema time",
  };
}

function ratingTendency(avg: number | null): string {
  if (avg == null) return "Rate films to build profile";
  if (avg >= 4.2) return "Generous enthusiast";
  if (avg >= 3.5) return "Selective optimist";
  if (avg >= 2.8) return "Balanced critic";
  return "Tough critic";
}

function Panel({
  title,
  meta,
  children,
}: {
  title: string;
  meta?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl bg-ink-900 p-4 ring-1 ring-white/[0.08]">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-zinc-500">
          {title}
        </h3>
        {meta && <span className="text-[11px] tabular-nums text-zinc-500">{meta}</span>}
      </div>
      {children}
    </section>
  );
}

function KpiTile({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="flex flex-col justify-between rounded-xl bg-ink-900 p-4 ring-1 ring-white/[0.08]">
      <div className="text-[11px] font-medium uppercase tracking-[0.05em] text-zinc-500">
        {label}
      </div>
      <div className="mt-2 truncate text-2xl font-semibold tracking-tight tabular-nums text-zinc-100">
        {value}
      </div>
      <div className="mt-1.5 text-[11.5px] text-zinc-400">
        <span className="block truncate">{sub}</span>
      </div>
    </div>
  );
}

function HBars({
  data,
  highlightTop = false,
  onLabel,
}: {
  data: Count[];
  highlightTop?: boolean;
  onLabel?: (label: string) => void;
}) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <div className="flex flex-col gap-2">
      {data.map((d, i) => (
        <div key={d.label} className="flex items-center gap-3">
          {onLabel ? (
            <button
              onClick={() => onLabel(d.label)}
              title={`See ${d.label}'s films`}
              className="w-28 shrink-0 truncate text-left text-[12px] text-zinc-300 underline-offset-2 transition hover:text-white hover:underline"
            >
              {d.label}
            </button>
          ) : (
            <span className="w-28 shrink-0 truncate text-[12px] text-zinc-300" title={d.label}>
              {d.label}
            </span>
          )}
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className={`h-full rounded-full ${
                highlightTop && i === 0 ? "bg-accent" : "bg-zinc-300"
              }`}
              style={{ width: `${(d.count / max) * 100}%` }}
            />
          </div>
          <span className="w-6 shrink-0 text-right text-[11px] tabular-nums text-zinc-500">
            {d.count}
          </span>
        </div>
      ))}
    </div>
  );
}

function GenrePie({ data, onGenre }: { data: Count[]; onGenre?: (label: string) => void }) {
  const total = data.reduce((s, d) => s + d.count, 0);
  if (total === 0) return null;
  let acc = 0;
  const stops = data.map((d, i) => {
    const start = (acc / total) * 360;
    acc += d.count;
    const end = (acc / total) * 360;
    return `${PIE_COLORS[i % PIE_COLORS.length]} ${start}deg ${end}deg`;
  });
  return (
    <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
      <div
        className="relative h-28 w-28 shrink-0 rounded-full"
        style={{ background: `conic-gradient(${stops.join(", ")})` }}
      >
        <div className="absolute inset-[22%] flex flex-col items-center justify-center rounded-full bg-ink-900 text-center">
          <span className="text-base font-semibold tabular-nums text-zinc-100">{total}</span>
          <span className="text-[9px] text-zinc-500">tags</span>
        </div>
      </div>
      <div className="flex w-full min-w-0 flex-1 flex-col gap-1.5">
        {data.map((d, i) => {
          const browsable = onGenre && TMDB_GENRES.some((g) => g.name === d.label);
          return (
            <div key={d.label} className="flex items-center gap-2 text-[12px]">
              <span
                className="h-2 w-2 shrink-0 rounded-sm"
                style={{ background: PIE_COLORS[i % PIE_COLORS.length] }}
              />
              {browsable ? (
                <button
                  onClick={() => onGenre!(d.label)}
                  title={`Browse ${d.label} films`}
                  className="min-w-0 flex-1 truncate text-left text-zinc-300 underline-offset-2 transition hover:text-white hover:underline"
                >
                  {d.label}
                </button>
              ) : (
                <span className="min-w-0 flex-1 truncate text-zinc-300">{d.label}</span>
              )}
              <span className="tabular-nums text-zinc-500">
                {d.count} · {Math.round((d.count / total) * 100)}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PosterRow({ movies }: { movies: MovieView[] }) {
  const select = useAppStore((s) => s.selectMovie);
  return (
    <div className="scroll-row flex gap-3 overflow-x-auto pb-1">
      {movies.map((m) => {
        const poster = posterSrc(m, "w185");
        return (
          <a
            key={m.tmdb_id}
            href={buildHref({ movieId: m.tmdb_id })}
            onClick={(e) => handleLinkClick(e, () => select(m.tmdb_id))}
            className="group w-[76px] shrink-0 text-left no-underline"
          >
            <div className="relative aspect-[2/3] w-full overflow-hidden rounded-md bg-ink-800 ring-1 ring-white/[0.08] transition group-hover:ring-white/25">
              {poster ? (
                <img src={poster} alt={m.title} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-zinc-600">
                  <FilmIcon width={18} height={18} />
                </div>
              )}
              {m.rating != null && (
                <div className="absolute bottom-1 right-1 flex items-center gap-0.5 rounded bg-black/80 px-1 text-[10px] font-semibold text-accent">
                  <StarIcon width={9} height={9} />
                  {(m.rating / 2).toFixed(1)}
                </div>
              )}
              {Math.max(m.rewatch_count, m.watch_dates.length) > 1 && (
                <div className="absolute left-1 top-1 rounded bg-black/80 px-1 text-[9px] font-semibold text-zinc-100">
                  {Math.max(m.rewatch_count + 1, m.watch_dates.length)}×
                </div>
              )}
            </div>
            <div className="mt-1.5 line-clamp-2 text-[11px] leading-tight text-zinc-300 group-hover:text-white">
              {m.title}
            </div>
          </a>
        );
      })}
    </div>
  );
}

export function StatsView() {
  const movies = useAppStore((s) => s.movies);
  const openPerson = useAppStore((s) => s.openPerson);
  const openAdvanced = useAppStore((s) => s.openAdvanced);
  const showToast = useAppStore((s) => s.showToast);
  const selectMovie = useAppStore((s) => s.selectMovie);
  const [range, setRange] = useState<StatsRange>("all");
  const [recapOpen, setRecapOpen] = useState(false);

  const browseGenre = (label: string) => {
    const g = TMDB_GENRES.find((x) => x.name === label);
    if (g) openAdvanced(g.id);
  };
  const s = useMemo(() => computeInsights(movies, range), [movies, range]);
  const yearInsights = useMemo(() => computeInsights(movies, "year"), [movies]);
  const currentYear = isoToday().slice(0, 4);

  if (movies.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 py-16 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/[0.05] text-zinc-400 ring-1 ring-white/[0.08]">
          <ChartIcon width={22} height={22} />
        </span>
        <p className="text-[13.5px] font-medium text-zinc-200">No insights yet</p>
        <p className="text-[12px] text-zinc-500">
          Add and rate watched films to unlock your viewing analytics.
        </p>
      </div>
    );
  }

  const time = formatWatchTime(s.totalMinutes);
  const monthMax = Math.max(1, ...s.months.map((m) => m.count));
  const ratingMax = Math.max(1, ...s.ratingDistribution);
  const avgRuntimeLabel =
    s.avgRuntime != null
      ? `${Math.floor(s.avgRuntime / 60)}h ${s.avgRuntime % 60}m`
      : null;
  const completionPct =
    s.totalTracked > 0 ? Math.round((s.watchedCount / s.totalTracked) * 100) : 0;

  const busiestLabel = s.busiestDay
    ? new Date(`${s.busiestDay.date}T00:00:00`).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
      })
    : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[12px] text-zinc-500">
          {range === "all"
            ? `${s.totalTracked} tracked · ${s.favoriteCount} favorites`
            : `${s.watchedCount} watched in period`}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {yearInsights.watchedCount > 0 && (
            <button
              type="button"
              onClick={() => setRecapOpen(true)}
              className="btn btn-secondary btn-sm text-[12px]"
            >
              <SparkIcon width={13} height={13} className="text-accent" />
              {currentYear} Recap
            </button>
          )}
          <div className="inline-flex rounded-lg bg-ink-900 p-0.5 ring-1 ring-white/[0.08]">
            {(Object.keys(RANGE_LABELS) as StatsRange[]).map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`rounded-md px-3 py-1 text-[12px] font-medium transition ${
                  range === r ? "bg-white/[0.12] text-white" : "text-zinc-500 hover:text-zinc-200"
                }`}
              >
                {RANGE_LABELS[r]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4 high-signal KPI tiles */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile
          label={range === "all" ? "Films Watched" : `Watched (${RANGE_LABELS[range]})`}
          value={`${s.watchedCount}${s.rewatchTotal > 0 ? ` (+${s.rewatchTotal})` : ""}`}
          sub={
            range === "all"
              ? `${completionPct}% of library · ${s.toWatchCount} queued`
              : `${s.diaryEntries} diary logs · ${s.ratedCount} rated`
          }
        />
        <KpiTile
          label="Screen Time"
          value={time.value}
          sub={avgRuntimeLabel ? `Avg ${avgRuntimeLabel} · ${time.sub}` : time.sub}
        />
        <KpiTile
          label="Rating Profile"
          value={s.avgRating != null ? `${s.avgRating.toFixed(2)} ★` : "—"}
          sub={
            s.avgRating != null
              ? `${ratingTendency(s.avgRating)} · ${s.fiveStarCount} five-star`
              : "No ratings logged yet"
          }
        />
        <KpiTile
          label="Viewing Rhythm"
          value={s.currentStreakWeeks > 0 ? `${s.currentStreakWeeks} wk streak` : `${s.diaryEntries} logs`}
          sub={
            s.busiestDay && busiestLabel
              ? `Peak: ${s.busiestDay.count} on ${busiestLabel}`
              : "Log watch dates to track streaks"
          }
        />
      </div>

      {/* Library status mix bar (All time) */}
      {range === "all" && s.totalTracked > 0 && (
        <div className="rounded-xl bg-ink-900 p-4 ring-1 ring-white/[0.08]">
          <div className="mb-2 flex items-center justify-between text-[11px]">
            <span className="font-semibold uppercase tracking-[0.06em] text-zinc-500">
              Library Breakdown
            </span>
            <span className="tabular-nums text-zinc-400">
              {s.watchedCount} watched · {s.watchingCount} watching · {s.toWatchCount} queued ·{" "}
              {s.droppedCount} dropped
            </span>
          </div>
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/[0.05]">
            <div
              className="bg-emerald-500"
              style={{ width: `${(s.watchedCount / s.totalTracked) * 100}%` }}
              title={`Watched: ${s.watchedCount}`}
            />
            <div
              className="bg-accent"
              style={{ width: `${(s.watchingCount / s.totalTracked) * 100}%` }}
              title={`Watching: ${s.watchingCount}`}
            />
            <div
              className="bg-zinc-400"
              style={{ width: `${(s.toWatchCount / s.totalTracked) * 100}%` }}
              title={`To Watch: ${s.toWatchCount}`}
            />
            <div
              className="bg-rose-500/80"
              style={{ width: `${(s.droppedCount / s.totalTracked) * 100}%` }}
              title={`Dropped: ${s.droppedCount}`}
            />
          </div>
        </div>
      )}

      {/* Heatmap */}
      <Panel title="Watch Activity Heatmap" meta={`${s.heatmapTotal} logs in last 52 weeks`}>
        <WatchHeatmap days={s.heatmap} max={s.heatmapMax} total={s.heatmapTotal} />
      </Panel>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {s.topGenres.length > 0 && (
          <Panel title="Genre Breakdown">
            <GenrePie data={s.topGenres} onGenre={browseGenre} />
          </Panel>
        )}

        <Panel
          title="Ratings Distribution"
          meta={s.ratedCount > 0 ? `${s.ratedCount} rated` : undefined}
        >
          <div className="flex h-32 items-end gap-1.5 pt-4">
            {s.ratingDistribution.map((count, i) => (
              <div key={i} className="group flex flex-1 flex-col items-center gap-1">
                {count > 0 && (
                  <span className="text-[10px] tabular-nums text-zinc-500 group-hover:text-zinc-200">
                    {count}
                  </span>
                )}
                <div className="flex w-full flex-1 items-end">
                  <div
                    className="w-full rounded-t bg-accent/85 transition group-hover:bg-accent"
                    style={{ height: `${(count / ratingMax) * 100}%` }}
                    title={`${(i + 1) / 2} stars: ${count}`}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-1.5 flex justify-between text-[10px] tabular-nums text-zinc-500">
            <span>0.5★</span>
            <span>1★</span>
            <span>2★</span>
            <span>3★</span>
            <span>4★</span>
            <span>5★</span>
          </div>
        </Panel>

        {s.topDirectors.length > 0 && (
          <Panel
            title="Most-Watched Directors"
            meta={`Top ${s.topDirectors.length} of ${s.distinctDirectors}`}
          >
            <HBars
              data={s.topDirectors}
              highlightTop
              onLabel={(name) => openPerson(name, "director")}
            />
          </Panel>
        )}

        {s.topActors.length > 0 && (
          <Panel
            title="Most-Seen Actors"
            meta={`Top ${s.topActors.length} of ${s.distinctActors}`}
          >
            <HBars
              data={s.topActors}
              highlightTop
              onLabel={(name) => openPerson(name, "cast")}
            />
          </Panel>
        )}

        {s.byDecade.length > 0 && (
          <Panel
            title="Release Eras"
            meta={s.favoriteDecade ? `Peak: ${s.favoriteDecade}` : undefined}
          >
            <HBars data={s.byDecade} highlightTop />
          </Panel>
        )}

        {s.runtimeDistribution.some((d) => d.count > 0) && (
          <Panel
            title="Runtime Distribution"
            meta={avgRuntimeLabel ? `Avg ${avgRuntimeLabel}` : undefined}
          >
            <HBars data={s.runtimeDistribution} />
          </Panel>
        )}

        {s.months.length > 0 && (
          <Panel
            title="Monthly Diary Cadence"
            meta={
              s.bestMonth
                ? `Best rated: ${s.bestMonth.label} (${s.bestMonth.avgRating?.toFixed(1)}★)`
                : undefined
            }
          >
            <div className="flex h-28 items-end gap-1.5 pt-3">
              {s.months.map((m) => (
                <div key={m.key} className="group flex flex-1 flex-col items-center gap-1">
                  <span className="text-[10px] tabular-nums text-zinc-500 group-hover:text-zinc-200">
                    {m.count}
                  </span>
                  <div className="flex w-full flex-1 items-end">
                    <div
                      className={`w-full rounded-t transition ${
                        s.bestMonth?.key === m.key
                          ? "bg-accent"
                          : "bg-zinc-300 group-hover:bg-white"
                      }`}
                      style={{ height: `${(m.count / monthMax) * 100}%` }}
                      title={`${m.label}: ${m.count} watched${
                        m.avgRating != null ? ` · avg ${m.avgRating.toFixed(1)}★` : ""
                      }`}
                    />
                  </div>
                  <span className="w-full truncate text-center text-[9.5px] text-zinc-500">
                    {m.label.split(" ")[0]}
                  </span>
                </div>
              ))}
            </div>
          </Panel>
        )}

        {s.topPlatforms.length > 0 && (
          <Panel title="Platforms & Venues">
            <HBars data={s.topPlatforms} highlightTop />
          </Panel>
        )}
      </div>

      {s.topRated.length > 0 && (
        <Panel title="Highest Rated">
          <PosterRow movies={s.topRated} />
        </Panel>
      )}

      {s.mostRewatched.length > 0 && (
        <Panel title="Most Rewatched">
          <PosterRow movies={s.mostRewatched} />
        </Panel>
      )}

      <AchievementsPanel movies={movies} />

      {recapOpen && (
        <div
          className="overlay items-center justify-center"
          onMouseDown={() => setRecapOpen(false)}
        >
          <div
            className="modal max-w-lg p-6 space-y-5"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-accent">
                  Year in Review
                </p>
                <h2 className="mt-0.5 text-xl font-semibold text-white">
                  {currentYear} Cinema Recap
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setRecapOpen(false)}
                aria-label="Close recap"
                className="icon-btn p-1.5"
              >
                <CloseIcon width={18} height={18} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="inset-panel p-3">
                <div className="text-[11px] text-zinc-500">Films Watched</div>
                <div className="mt-1 text-xl font-semibold font-mono text-zinc-100 tabular-nums">
                  {yearInsights.watchedCount}
                </div>
              </div>
              <div className="inset-panel p-3">
                <div className="text-[11px] text-zinc-500">Screen Time</div>
                <div className="mt-1 text-xl font-semibold font-mono text-zinc-100 tabular-nums">
                  {formatWatchTime(yearInsights.totalMinutes).value}
                </div>
              </div>
              <div className="inset-panel p-3">
                <div className="text-[11px] text-zinc-500">Top Genre</div>
                <div className="mt-1 truncate text-[15px] font-semibold text-zinc-100">
                  {yearInsights.topGenres[0]?.label ?? "—"}
                </div>
              </div>
              <div className="inset-panel p-3">
                <div className="text-[11px] text-zinc-500">Top Director</div>
                <div className="mt-1 truncate text-[15px] font-semibold text-zinc-100">
                  {yearInsights.topDirectors[0]?.label ?? "—"}
                </div>
              </div>
            </div>

            {yearInsights.topRated.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-400">
                  Top Rated of {currentYear}
                </div>
                <div className="grid grid-cols-4 gap-2.5">
                  {yearInsights.topRated.slice(0, 4).map((m) => {
                    const poster = posterSrc(m, "w185");
                    return (
                      <a
                        key={m.tmdb_id}
                        href={buildHref({ movieId: m.tmdb_id })}
                        onClick={(e) =>
                          handleLinkClick(e, () => {
                            setRecapOpen(false);
                            selectMovie(m.tmdb_id);
                          })
                        }
                        title={m.title}
                        className="group relative aspect-[2/3] overflow-hidden rounded-lg bg-ink-800 ring-1 ring-white/[0.1]"
                      >
                        {poster ? (
                          <img
                            src={poster}
                            alt={m.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center p-2 text-center text-[10px] text-zinc-500">
                            {m.title}
                          </div>
                        )}
                      </a>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const topTitles = yearInsights.topRated
                    .slice(0, 4)
                    .map((m) => `${m.title}${m.rating != null ? ` (${(m.rating / 2).toFixed(1)}★)` : ""}`)
                    .join(", ");
                  const lines = [
                    `My ${currentYear} Movie Tracker Recap`,
                    `Films watched: ${yearInsights.watchedCount}`,
                    `Screen time: ${formatWatchTime(yearInsights.totalMinutes).value}`,
                    yearInsights.avgRating != null
                      ? `Average rating: ${yearInsights.avgRating.toFixed(2)}★`
                      : null,
                    yearInsights.topGenres[0]
                      ? `Top genre: ${yearInsights.topGenres[0].label}`
                      : null,
                    yearInsights.topDirectors[0]
                      ? `Top director: ${yearInsights.topDirectors[0].label}`
                      : null,
                    topTitles ? `Top picks: ${topTitles}` : null,
                  ]
                    .filter(Boolean)
                    .join("\n");
                  void navigator.clipboard?.writeText(lines).then(() => {
                    showToast("Copied recap summary to clipboard");
                  });
                }}
                className="btn btn-primary btn-sm"
              >
                Copy summary
              </button>
              <button
                type="button"
                onClick={() => setRecapOpen(false)}
                className="btn btn-ghost btn-sm"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
