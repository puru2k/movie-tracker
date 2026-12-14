import { useMemo } from "react";
import type { MovieView } from "../types";
import { computeAchievements, computeChallenges, type AchievementTier } from "../lib/achievements";
import { CheckIcon } from "./Icons";

const TIER_LABEL: Record<AchievementTier, string> = {
  bronze: "I",
  silver: "II",
  gold: "III",
  obsidian: "IV",
};

const TIER_RING: Record<AchievementTier, string> = {
  bronze: "text-amber-600/90 ring-amber-600/30",
  silver: "text-zinc-300 ring-zinc-300/30",
  gold: "text-accent ring-accent/40",
  obsidian: "text-emerald-400 ring-emerald-400/40",
};

export function AchievementsPanel({ movies }: { movies: MovieView[] }) {
  const achievements = useMemo(() => computeAchievements(movies), [movies]);
  const challenges = useMemo(() => computeChallenges(movies), [movies]);
  const earnedCount = achievements.filter((a) => a.earned).length;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <section className="rounded-xl bg-ink-900 p-4 ring-1 ring-white/[0.08]">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-zinc-500">
            Achievements
          </h3>
          <span className="text-[11px] tabular-nums text-zinc-400">
            {earnedCount} / {achievements.length} unlocked
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {achievements.map((a) => {
            const pct = Math.round((a.current / a.target) * 100);
            return (
              <div
                key={a.id}
                className={`flex flex-col justify-between gap-2 rounded-lg p-3 ring-1 transition ${
                  a.earned
                    ? "bg-white/[0.05] ring-white/[0.16]"
                    : "bg-ink-950/60 ring-white/[0.06]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded text-[9px] font-bold ring-1 ${
                          a.earned ? TIER_RING[a.tier] : "text-zinc-600 ring-white/[0.08]"
                        }`}
                      >
                        {TIER_LABEL[a.tier]}
                      </span>
                      <span
                        className={`truncate text-[12.5px] font-medium ${
                          a.earned ? "text-zinc-100" : "text-zinc-300"
                        }`}
                      >
                        {a.name}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-zinc-500">
                      {a.description}
                    </p>
                  </div>
                  {a.earned ? (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                      <CheckIcon width={11} height={11} strokeWidth={2.5} />
                    </span>
                  ) : (
                    <span className="shrink-0 text-[10.5px] tabular-nums text-zinc-500">
                      {a.current}/{a.target}
                    </span>
                  )}
                </div>
                {!a.earned && (
                  <div className="h-1 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full bg-zinc-400"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-xl bg-ink-900 p-4 ring-1 ring-white/[0.08]">
        <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-zinc-500">
          Seasonal & Annual Challenges
        </h3>
        <div className="flex flex-col gap-4">
          {challenges.map((c) => {
            const pct = Math.round((c.current / c.target) * 100);
            const done = c.current >= c.target;
            return (
              <div key={c.id}>
                <div className="mb-1.5 flex items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[13px] font-medium text-zinc-100">{c.name}</span>
                    <span className="ml-2 text-[11px] text-zinc-500">{c.period}</span>
                  </div>
                  <span
                    className={`shrink-0 text-[12px] font-semibold tabular-nums ${
                      done ? "text-accent" : "text-zinc-300"
                    }`}
                  >
                    {c.current} / {c.target}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className={`h-full rounded-full ${done ? "bg-accent" : "bg-zinc-300"}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="mt-1 text-[11px] text-zinc-500">{c.description}</div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
