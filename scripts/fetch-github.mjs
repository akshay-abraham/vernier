#!/usr/bin/env node
/**
 * Fetch real @akshay-abraham GitHub contribution calendar at build time
 * and cache into src/data/github-cache.json (zero browser latency).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const OUT_FILE = join(ROOT, 'src/data/github-cache.json');
const USERNAME = 'akshay-abraham';

function loadEnv(filePath) {
  if (!existsSync(filePath)) return;
  for (const raw of readFileSync(filePath, 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const k = line.slice(0, eq).trim();
    const v = line
      .slice(eq + 1)
      .trim()
      .replace(/^["']|["']$/g, '');
    if (k && !(k in process.env)) process.env[k] = v;
  }
}

loadEnv(join(ROOT, '.env.local'));

const SAFE_MODE = process.argv.includes('--safe');

async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchViaGraphQL(token) {
  // Query `viewer` so authenticated tokens with `read:user` include both
  // personal private/public repos and organization (lyraedu) private/public contributions
  // without exposing any private repo names, commit messages, or source code.
  const query = `
    query {
      viewer {
        login
        contributionsCollection {
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
                contributionLevel
              }
            }
          }
        }
      }
    }
  `;
  const res = await fetchWithTimeout('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'vernier-akshay-abraham',
    },
    body: JSON.stringify({ query }),
  });
  if (!res.ok) throw new Error(`GitHub GraphQL returned ${res.status}`);
  const json = await res.json();
  if (Array.isArray(json?.errors) && json.errors.length > 0) {
    throw new Error(
      `GitHub GraphQL error: ${json.errors.map((e) => e.message).join('; ')}`
    );
  }
  const viewer = json?.data?.viewer;
  const cal = viewer?.contributionsCollection?.contributionCalendar;
  if (!cal) throw new Error('Missing contributionCalendar in GraphQL response');

  const levelMap = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4,
  };
  const days = cal.weeks.flatMap((w) =>
    w.contributionDays.map((d) => ({
      date: d.date,
      count: d.contributionCount,
      level: levelMap[d.contributionLevel] ?? 0,
    }))
  );
  return {
    username: viewer.login || USERNAME,
    total: cal.totalContributions,
    fetchedAt: new Date().toISOString().slice(0, 10),
    source: 'github-graphql',
    days,
  };
}

async function fetchViaPublicHtml() {
  const res = await fetchWithTimeout(
    `https://github.com/users/${USERNAME}/contributions`,
    {
      headers: { 'User-Agent': 'vernier-akshay-abraham' },
    }
  );
  if (!res.ok) throw new Error(`GitHub HTML returned ${res.status}`);
  const html = await res.text();
  const days = [];
  const tagRe = /<td\b[^>]*data-date="(\d{4}-\d{2}-\d{2})"[^>]*>/g;
  let match;
  while ((match = tagRe.exec(html)) !== null) {
    const levelMatch = match[0].match(/data-level="(\d)"/);
    if (!levelMatch) continue;
    const level = Number(levelMatch[1]);
    days.push({
      date: match[1],
      count: level === 0 ? 0 : level * 2,
      level,
    });
  }
  days.sort((a, b) => a.date.localeCompare(b.date));
  const totalMatch = html.match(/([\d,]+)\s+contributions\s+in\s+the\s+last/i);
  const total = totalMatch
    ? Number(totalMatch[1].replace(/,/g, ''))
    : days.reduce((sum, d) => sum + d.count, 0);

  return {
    username: USERNAME,
    total,
    fetchedAt: new Date().toISOString().slice(0, 10),
    source: 'github-public',
    days,
  };
}

async function main() {
  const token = process.env.GITHUB_TOKEN?.trim();
  let data;
  if (token) {
    try {
      data = await fetchViaGraphQL(token);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(
        `GitHub GraphQL sync failed (${msg}); falling back to public contributions HTML.`
      );
      data = await fetchViaPublicHtml();
    }
  } else {
    data = await fetchViaPublicHtml();
  }

  if (!data.days.length) {
    throw new Error('No contribution days parsed from GitHub.');
  }
  writeFileSync(OUT_FILE, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  console.log(
    `Cached ${data.days.length} days (${data.total} contributions) via ${data.source}.`
  );
}

main().catch((err) => {
  const msg = err instanceof Error ? err.message : String(err);
  if (SAFE_MODE && existsSync(OUT_FILE)) {
    console.warn(
      `GitHub live sync skipped (${msg}); keeping committed fallback cache.`
    );
    process.exit(0);
  }
  console.error(msg);
  process.exit(1);
});
