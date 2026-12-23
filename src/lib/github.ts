import cache from '@/data/github-cache.json';

export interface ContributionDay {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface GithubCalendarData {
  username: string;
  total: number;
  fetchedAt: string;
  source: string;
  days: ContributionDay[];
}

export interface ContributionThresholds {
  t1: number;
  t2: number;
  t3: number;
}

/**
 * Outlier-resistant quantile threshold calibration for daily contributions.
 * Prevents a single extreme spike day (e.g. 52 commits) from flattening all
 * normal active days (1..13 commits) into Level 1, giving crisp visual
 * differentiation across quiet, steady, heavy, and burst days.
 */
export function computeContributionThresholds(
  days: readonly ContributionDay[]
): ContributionThresholds {
  const activeCounts = days
    .map((d) => d.count)
    .filter((c) => c > 0)
    .sort((a, b) => a - b);

  if (activeCounts.length < 4) {
    return { t1: 1, t2: 3, t3: 6 };
  }

  const pick = (pct: number) =>
    activeCounts[
      Math.min(
        activeCounts.length - 1,
        Math.max(0, Math.floor((activeCounts.length - 1) * pct))
      )
    ];

  const t1 = Math.max(1, pick(0.32));
  const t2 = Math.max(t1 + 1, pick(0.64));
  const t3 = Math.max(t2 + 1, pick(0.86));
  return { t1, t2, t3 };
}

export function calibrateContributionLevel(
  count: number,
  thresholds: ContributionThresholds
): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count <= thresholds.t1) return 1;
  if (count <= thresholds.t2) return 2;
  if (count <= thresholds.t3) return 3;
  return 4;
}

export function computeLongestStreak(days: readonly ContributionDay[]): number {
  let best = 0;
  let current = 0;
  for (const day of days) {
    if (day.level > 0 || day.count > 0) {
      current++;
      if (current > best) best = current;
    } else {
      current = 0;
    }
  }
  return best;
}

export function getGithubCalendar(): GithubCalendarData & {
  longestStreak: number;
  activeDays: number;
  thresholds: ContributionThresholds;
} {
  const raw = cache as GithubCalendarData;
  const hasExactCounts = raw.source === 'github-graphql';
  const thresholds = computeContributionThresholds(raw.days);

  const calibratedDays: ContributionDay[] = raw.days.map((day) => ({
    ...day,
    level: hasExactCounts
      ? calibrateContributionLevel(day.count, thresholds)
      : day.level,
  }));

  const activeDays = calibratedDays.filter(
    (d) => d.level > 0 || d.count > 0
  ).length;

  return {
    ...raw,
    days: calibratedDays,
    longestStreak: computeLongestStreak(calibratedDays),
    activeDays,
    thresholds,
  };
}
