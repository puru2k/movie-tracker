import type { MovieView } from "../types";
import { isoToday } from "./format";
import { computeStreakWeeks } from "./stats";

export type AchievementTier = "bronze" | "silver" | "gold" | "obsidian";

interface Achievement {
  id: string;
  name: string;
  description: string;
  tier: AchievementTier;
  current: number;
  target: number;
  earned: boolean;
}

interface Challenge {
  id: string;
  name: string;
  description: string;
  current: number;
  target: number;
  period: string;
}

function mk(
  id: string,
  name: string,
  description: string,
  tier: AchievementTier,
  current: number,
  target: number,
): Achievement {
  return {
    id,
    name,
    description,
    tier,
    current: Math.min(current, target),
    target,
    earned: current >= target,
  };
}

function countGenre(movies: MovieView[], genre: string): number {
  return movies.filter((m) => m.genres.includes(genre)).length;
}

export function computeAchievements(movies: MovieView[]): Achievement[] {
  const watched = movies.filter((m) => m.status === "watched");
  const watchedCount = watched.length;

  const reviewCount = watched.filter(
    (m) => (m.review && m.review.trim()) || (m.notes && m.notes.trim()),
  ).length;

  const decades = new Set<string>();
  let pre1960Count = 0;
  for (const m of watched) {
    if (!m.release_date) continue;
    const y = Number(m.release_date.slice(0, 4));
    if (Number.isFinite(y)) {
      decades.add(`${Math.floor(y / 10) * 10}`);
      if (y < 1960) pre1960Count += 1;
    }
  }

  const genres = new Set(watched.flatMap((m) => m.genres));

  const dayCounts = new Map<string, number>();
  for (const m of movies) {
    for (const d of m.watch_dates) dayCounts.set(d, (dayCounts.get(d) ?? 0) + 1);
  }
  const busiestDay = Math.max(0, ...dayCounts.values());

  const maxRewatch = Math.max(
    0,
    ...movies.map((m) => Math.max(m.rewatch_count + (m.status === "watched" ? 1 : 0), m.watch_dates.length)),
  );

  const distinctRatingScores = new Set(
    watched.map((m) => m.rating).filter((r): r is number => r != null),
  ).size;
  const halfStarAssassin = watched.filter((m) => m.rating != null && m.rating <= 2).length;
  const ratedMasterpieces = watched.filter((m) => m.rating === 10).length;
  const epicCount = watched.filter((m) => (m.runtime ?? 0) >= 180).length;
  const quickFlickCount = watched.filter((m) => m.runtime != null && m.runtime > 0 && m.runtime < 90).length;
  const totalHours = Math.floor(
    watched.reduce(
      (sum, m) => sum + (m.runtime ?? 0) * Math.max(m.watch_dates.length, m.rewatch_count + 1),
      0,
    ) / 60,
  );
  const rewatchedFilmsCount = watched.filter(
    (m) => m.rewatch_count > 0 || m.watch_dates.length > 1,
  ).length;
  const diaryEntries = movies.reduce((n, m) => n + m.watch_dates.length, 0);
  const streakWeeks = computeStreakWeeks(movies.flatMap((m) => m.watch_dates));
  const distinctTags = new Set(movies.flatMap((m) => m.tags)).size;
  const droppedCount = movies.filter((m) => m.status === "dropped").length;
  const queuedCount = movies.filter((m) => m.status === "to_watch").length;
  const spoilerCount = movies.filter((m) => m.spoiler === 1).length;

  const directorCounts = new Map<string, number>();
  for (const m of watched) {
    if (m.director) directorCounts.set(m.director, (directorCounts.get(m.director) ?? 0) + 1);
  }
  const maxDirector = Math.max(0, ...directorCounts.values());
  const directorsWithThreePlus = [...directorCounts.values()].filter((c) => c >= 3).length;

  return [
    // Major Watch Milestones
    mk("century", "Century Club", "Watch 100 films", "bronze", watchedCount, 100),
    mk("archivist250", "Celluloid Quarter-Grand", "Watch 250 films", "silver", watchedCount, 250),
    mk("club500", "The 500 Club", "Watch 500 films — your eyes owe you popcorn", "gold", watchedCount, 500),
    mk("club1000", "Immortal Cinephile", "Watch 1,000 films — you legally live in a theatre", "obsidian", watchedCount, 1000),
    mk("1000hours", "41-Day Bender", "Log 1,000 hours of screen time", "obsidian", totalHours, 1000),

    // Whacky & Quirky Badges
    mk("answer42", "The Answer", "Track 42 films — the meaning of cinema & everything", "bronze", movies.length, 42),
    mk("groundhog", "Groundhog Loop", "Watch the exact same film 10 times", "obsidian", maxRewatch, 10),
    mk("allday", "Couch Fossil", "Log 5 films in a single day without touching grass", "gold", busiestDay, 5),
    mk("hoarder", "Watchlist Hoarder", "Pile up 50 films in To Watch instead of picking one", "silver", queuedCount, 50),
    mk("quitter", "Life Is Too Short", "Drop 5 films mid-watch without guilt", "bronze", droppedCount, 5),
    mk("harsh", "Zero Chill Critic", "Hand out 10 brutal 0.5★–1★ pans", "silver", halfStarAssassin, 10),
    mk("spoiler-goblin", "Spoiler Goblin", "Lock 5 reviews behind spoiler tags", "bronze", spoilerCount, 5),

    // Endurance, Time Travel & Taste
    mk("bladder", "Bladder of Steel", "Survive 10 epics at 3+ hours each", "gold", epicCount, 10),
    mk("speedrun", "Short Attention Span", "Finish 15 brisk films under 90 minutes", "bronze", quickFlickCount, 15),
    mk("decades", "Time Paradox", "Watch films spanning 8 different decades", "gold", decades.size, 8),
    mk("silent-relic", "Pre-1960 Relic", "Watch 5 films released before 1960", "silver", pre1960Count, 5),
    mk("genres", "Genre Omnivore", "Watch 15 distinct genres", "silver", genres.size, 15),
    mk("doc", "Reality Check", "Watch 15 documentaries", "bronze", countGenre(watched, "Documentary"), 15),
    mk("anim", "Frame by Frame", "Watch 25 animated films", "silver", countGenre(watched, "Animation"), 25),

    // Directors, Writing & Dedication
    mk("auteur", "Auteur Obsession", "Watch 10 films by a single director", "gold", maxDirector, 10),
    mk("curated-directors", "Film School Dropout", "Watch 3+ films from 6 directors", "silver", directorsWithThreePlus, 6),
    mk("palette", "Perfectionist Scale", "Use all 10 half-star rating scores (0.5★ to 5★)", "gold", distinctRatingScores, 10),
    mk("fivestar", "Canon Architect", "Award 25 perfect 5★ ratings", "gold", ratedMasterpieces, 25),
    mk("critic", "Midnight Essayist", "Write 50 reviews or notes", "gold", reviewCount, 50),
    mk("streak26", "Half-Year Ritual", "Watch weekly for 26 weeks straight", "obsidian", streakWeeks, 26),
    mk("diarist", "Dedicated Diarist", "Log 250 dated viewings", "gold", diaryEntries, 250),
    mk("rewatcher", "Habitual Rewatcher", "Rewatch 25 different films", "silver", rewatchedFilmsCount, 25),
    mk("tagger", "Chaos Taxonomist", "Invent 25 custom tags", "bronze", distinctTags, 25),
  ];
}

export function computeChallenges(movies: MovieView[]): Challenge[] {
  const today = isoToday();
  const year = today.slice(0, 4);
  const yearNum = Number(year);
  const month = today.slice(0, 7);
  const monthNum = Number(today.slice(5, 7));
  const monthName = new Date(`${today}T00:00:00`).toLocaleDateString(undefined, {
    month: "long",
  });

  // Determine current meteorological season and its 3 YYYY-MM keys
  let seasonLabel = "Winter";
  let seasonMonths: string[] = [];
  if (monthNum === 12) {
    seasonLabel = `Winter ${yearNum}/${String((yearNum + 1) % 100).padStart(2, "0")}`;
    seasonMonths = [`${yearNum}-12`, `${yearNum + 1}-01`, `${yearNum + 1}-02`];
  } else if (monthNum <= 2) {
    seasonLabel = `Winter ${yearNum - 1}/${String(yearNum % 100).padStart(2, "0")}`;
    seasonMonths = [`${yearNum - 1}-12`, `${yearNum}-01`, `${yearNum}-02`];
  } else if (monthNum <= 5) {
    seasonLabel = `Spring ${year}`;
    seasonMonths = [`${yearNum}-03`, `${yearNum}-04`, `${yearNum}-05`];
  } else if (monthNum <= 8) {
    seasonLabel = `Summer ${year}`;
    seasonMonths = [`${yearNum}-06`, `${yearNum}-07`, `${yearNum}-08`];
  } else {
    seasonLabel = `Autumn ${year}`;
    seasonMonths = [`${yearNum}-09`, `${yearNum}-10`, `${yearNum}-11`];
  }
  const seasonMonthSet = new Set(seasonMonths);

  const logsInSeason = (m: MovieView) =>
    m.watch_dates.filter((d) => seasonMonthSet.has(d.slice(0, 7))).length;

  const watchedThisYear = movies.reduce(
    (n, m) => n + m.watch_dates.filter((d) => d.slice(0, 4) === year).length,
    0,
  );
  const watchedThisMonth = movies.reduce(
    (n, m) => n + m.watch_dates.filter((d) => d.slice(0, 7) === month).length,
    0,
  );
  const watchedThisSeason = movies.reduce((n, m) => n + logsInSeason(m), 0);

  const watchedInYearFilms = movies.filter((m) =>
    m.watch_dates.some((d) => d.slice(0, 4) === year),
  );
  const watchedInSeasonFilms = movies.filter((m) => logsInSeason(m) > 0);

  const genresThisYear = new Set(watchedInYearFilms.flatMap((m) => m.genres));
  const decadesThisYear = new Set(
    watchedInYearFilms
      .filter((m) => m.release_date)
      .map((m) => Math.floor(Number(m.release_date!.slice(0, 4)) / 10) * 10),
  );
  const directorsThisYear = new Set(
    watchedInYearFilms.map((m) => m.director).filter((d): d is string => Boolean(d)),
  );
  const ratedThisYear = watchedInYearFilms.filter((m) => m.rating != null).length;
  const reviewsThisYear = watchedInYearFilms.filter(
    (m) => (m.review && m.review.trim()) || (m.notes && m.notes.trim()),
  ).length;
  const classicsThisYear = watchedInYearFilms.filter(
    (m) => m.release_date && Number(m.release_date.slice(0, 4)) < 1980,
  ).length;
  const epicsThisYear = watchedInYearFilms.filter((m) => (m.runtime ?? 0) >= 180).length;
  const rewatchesThisYear = watchedInYearFilms.filter(
    (m) => m.rewatch_count > 0 || m.watch_dates.length > 1,
  ).length;

  const streakWeeks = computeStreakWeeks(movies.flatMap((m) => m.watch_dates));

  const octoberHorror = movies
    .filter((m) => m.genres.includes("Horror"))
    .reduce(
      (n, m) => n + m.watch_dates.filter((d) => d.slice(0, 4) === year && d.slice(5, 7) === "10").length,
      0,
    );

  // Seasonal themed challenges
  const seasonalGenreTarget =
    monthNum === 12 || monthNum <= 2
      ? {
          id: "winter-cozy",
          name: "Winter Hibernation",
          description: "Watch 10 Drama, Romance, or Animation films this winter",
          genres: ["Drama", "Romance", "Animation"],
          target: 10,
        }
      : monthNum <= 5
        ? {
            id: "spring-matinee",
            name: "Spring Awakening",
            description: "Watch 10 Comedy, Adventure, or Documentary films this spring",
            genres: ["Comedy", "Adventure", "Documentary"],
            target: 10,
          }
        : monthNum <= 8
          ? {
              id: "summer-blockbuster",
              name: "Summer Blockbuster Pass",
              description: "Watch 12 Action, Sci-Fi, or Thriller films this summer",
              genres: ["Action", "Science Fiction", "Thriller"],
              target: 12,
            }
          : {
              id: "autumn-noir",
              name: "Autumn Shadows",
              description: "Watch 12 Mystery, Crime, or Horror films this autumn",
              genres: ["Mystery", "Crime", "Horror"],
              target: 12,
            };

  const seasonalGenreCount = watchedInSeasonFilms.filter((m) =>
    m.genres.some((g) => seasonalGenreTarget.genres.includes(g)),
  ).length;

  const seasonalHighRatedCount = watchedInSeasonFilms.filter(
    (m) => m.rating != null && m.rating >= 8,
  ).length;

  const seasonalFreshCount = watchedInSeasonFilms.filter(
    (m) => m.release_date && Number(m.release_date.slice(0, 4)) >= yearNum - 2,
  ).length;

  return [
    // Monthly & Seasonal Challenges
    {
      id: "month12",
      name: "12 This Month",
      description: "Three films a week this month",
      current: Math.min(watchedThisMonth, 12),
      target: 12,
      period: monthName,
    },
    {
      id: "season-pass",
      name: "Seasonal Watch Pass",
      description: "Log 25 watches during the current season",
      current: Math.min(watchedThisSeason, 25),
      target: 25,
      period: seasonLabel,
    },
    {
      id: seasonalGenreTarget.id,
      name: seasonalGenreTarget.name,
      description: seasonalGenreTarget.description,
      current: Math.min(seasonalGenreCount, seasonalGenreTarget.target),
      target: seasonalGenreTarget.target,
      period: seasonLabel,
    },
    {
      id: "season-gems",
      name: "Seasonal Standouts",
      description: "Find 8 films rated 4★ or higher this season",
      current: Math.min(seasonalHighRatedCount, 8),
      target: 8,
      period: seasonLabel,
    },
    {
      id: "season-fresh",
      name: "New Release Scout",
      description: `Watch 8 recent releases (${yearNum - 2}–${yearNum}) this season`,
      current: Math.min(seasonalFreshCount, 8),
      target: 8,
      period: seasonLabel,
    },
    {
      id: "hallow31",
      name: "31 Nights of Horror",
      description: "Watch 31 horror films in October",
      current: Math.min(octoberHorror, 31),
      target: 31,
      period: `October ${year}`,
    },
    {
      id: "streak10",
      name: "10-Week Consistency",
      description: "At least one film every week",
      current: Math.min(streakWeeks, 10),
      target: 10,
      period: "Active",
    },

    // Annual Challenges
    {
      id: "year100",
      name: "100 in a Year",
      description: "Average ~2 films every week",
      current: Math.min(watchedThisYear, 100),
      target: 100,
      period: year,
    },
    {
      id: "year250",
      name: "250 Annual Odyssey",
      description: "Watch 250 films in a single calendar year",
      current: Math.min(watchedThisYear, 250),
      target: 250,
      period: year,
    },
    {
      id: "decades6",
      name: "Six-Decade Tour",
      description: "Watch films from 6 eras this year",
      current: Math.min(decadesThisYear.size, 6),
      target: 6,
      period: year,
    },
    {
      id: "genres12",
      name: "12 Genres",
      description: "Cover 12 genres this year",
      current: Math.min(genresThisYear.size, 12),
      target: 12,
      period: year,
    },
    {
      id: "directors25",
      name: "25 Voices",
      description: "Explore 25 different directors this year",
      current: Math.min(directorsThisYear.size, 25),
      target: 25,
      period: year,
    },
    {
      id: "rate50",
      name: "Score 50 Films",
      description: "Rate 50 logged watches this year",
      current: Math.min(ratedThisYear, 50),
      target: 50,
      period: year,
    },
    {
      id: "reviews25",
      name: "25 Annual Takes",
      description: "Write 25 reviews or notes this year",
      current: Math.min(reviewsThisYear, 25),
      target: 25,
      period: year,
    },
    {
      id: "classics10",
      name: "Time Capsule",
      description: "Watch 10 films released before 1980 this year",
      current: Math.min(classicsThisYear, 10),
      target: 10,
      period: year,
    },
    {
      id: "epics5",
      name: "Annual Marathoner",
      description: "Finish 5 epics at 3+ hours this year",
      current: Math.min(epicsThisYear, 5),
      target: 5,
      period: year,
    },
    {
      id: "rewatch10",
      name: "Double-Back Year",
      description: "Revisit 10 comfort classics or favorites this year",
      current: Math.min(rewatchesThisYear, 10),
      target: 10,
      period: year,
    },
  ];
}
