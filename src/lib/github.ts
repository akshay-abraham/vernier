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
} {
  const raw = cache as GithubCalendarData;
  const activeDays = raw.days.filter((d) => d.level > 0 || d.count > 0).length;
  return {
    ...raw,
    longestStreak: computeLongestStreak(raw.days),
    activeDays,
  };
}
