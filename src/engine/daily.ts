import { CATEGORIES, CATEGORY_BY_ID, type CategoryDataset, type CategoryEntry } from '../data';
import type { RoundEvaluation, TargetZone } from './scoring';

export const ROUNDS_PER_RUN = 5;
export const ROUND_SECONDS = 30;

export interface RoundConfig {
  roundIndex: number;
  categoryId: string;
  zone: TargetZone;
}

export interface RoundResult {
  roundIndex: number;
  categoryId: string;
  zone: TargetZone;
  answer: CategoryEntry | null;
  evaluation: RoundEvaluation;
  timeUsedSeconds: number;
}

export interface DailyStats {
  gamesPlayed: number;
  currentStreak: number;
  maxStreak: number;
  totalScore: number;
  bestScore: number;
  deadCenters: number;
  lastCompletedDate: string | null;
}

export interface SavedDailyRun {
  dateKey: string;
  results: RoundResult[];
  completed: boolean;
}

const STATS_KEY = 'sweetspot_stats_v1';
const DAILY_KEY = 'sweetspot_daily_v1';

// Deterministic America/New_York date key (YYYY-MM-DD)
export function getNewYorkDateKey(now: Date = new Date()): string {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return fmt.format(now); // YYYY-MM-DD
}

export function formatDateLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

// Mulberry32 deterministic PRNG
export function hashSeed(str: string): number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return (h >>> 0) || 1;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Five distinct popularity strata so each daily round feels fresh & varied
export const ZONE_STRATA: TargetZone[][] = [
  [
    { min: 8, max: 18, bullseye: 13 },
    { min: 10, max: 20, bullseye: 15 },
  ],
  [
    { min: 14, max: 24, bullseye: 19 },
    { min: 16, max: 26, bullseye: 21 },
  ],
  [
    { min: 22, max: 32, bullseye: 27 },
    { min: 25, max: 35, bullseye: 30 },
  ],
  [
    { min: 32, max: 42, bullseye: 37 },
    { min: 35, max: 45, bullseye: 40 },
  ],
  [
    { min: 42, max: 52, bullseye: 47 },
    { min: 45, max: 55, bullseye: 50 },
  ],
];

export const ALL_ZONE_PRESETS: TargetZone[] = ZONE_STRATA.flat();

export function buildDailyRounds(dateKey: string): RoundConfig[] {
  const rng = mulberry32(hashSeed(`sweet-spot-daily-v2:${dateKey}`));
  const pool = [...CATEGORIES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const chosen = pool.slice(0, ROUNDS_PER_RUN);

  // Pick one zone from each of the 5 strata, then shuffle their order deterministically
  const zones = ZONE_STRATA.map((group) => group[Math.floor(rng() * group.length)]);
  for (let i = zones.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [zones[i], zones[j]] = [zones[j], zones[i]];
  }

  return chosen.map((cat, idx) => ({
    roundIndex: idx,
    categoryId: cat.id,
    zone: zones[idx],
  }));
}

export function buildPracticeRounds(categoryId?: string): RoundConfig[] {
  const pickDistinctZones = (count: number) =>
    [...ZONE_STRATA]
      .sort(() => Math.random() - 0.5)
      .slice(0, count)
      .map((group) => group[Math.floor(Math.random() * group.length)]);

  if (categoryId && CATEGORY_BY_ID[categoryId]) {
    const zones = pickDistinctZones(3);
    return zones.map((zone, idx) => ({
      roundIndex: idx,
      categoryId,
      zone,
    }));
  }

  const shuffled = [...CATEGORIES].sort(() => Math.random() - 0.5).slice(0, ROUNDS_PER_RUN);
  const zones = pickDistinctZones(ROUNDS_PER_RUN);
  return shuffled.map((cat, idx) => ({
    roundIndex: idx,
    categoryId: cat.id,
    zone: zones[idx],
  }));
}

export function getCategory(id: string): CategoryDataset {
  return CATEGORY_BY_ID[id] ?? CATEGORIES[0];
}

export function loadStats(): DailyStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (raw) return JSON.parse(raw) as DailyStats;
  } catch {
    // ignore storage errors
  }
  return {
    gamesPlayed: 0,
    currentStreak: 0,
    maxStreak: 0,
    totalScore: 0,
    bestScore: 0,
    deadCenters: 0,
    lastCompletedDate: null,
  };
}

function isNextDay(prevKey: string, nextKey: string): boolean {
  const [py, pm, pd] = prevKey.split('-').map(Number);
  const [ny, nm, nd] = nextKey.split('-').map(Number);
  const prev = Date.UTC(py, pm - 1, pd);
  const next = Date.UTC(ny, nm - 1, nd);
  return Math.round((next - prev) / 86400000) === 1;
}

export function recordDailyCompletion(dateKey: string, results: RoundResult[]): DailyStats {
  const stats = loadStats();
  if (stats.lastCompletedDate === dateKey) return stats;

  const totalRunScore = results.reduce((s, r) => s + r.evaluation.score, 0);
  const deadCenterCount = results.filter((r) => r.evaluation.tier === 'dead-center').length;

  const nextStreak =
    stats.lastCompletedDate && isNextDay(stats.lastCompletedDate, dateKey)
      ? stats.currentStreak + 1
      : 1;

  const updated: DailyStats = {
    gamesPlayed: stats.gamesPlayed + 1,
    currentStreak: nextStreak,
    maxStreak: Math.max(stats.maxStreak, nextStreak),
    totalScore: stats.totalScore + totalRunScore,
    bestScore: Math.max(stats.bestScore, totalRunScore),
    deadCenters: stats.deadCenters + deadCenterCount,
    lastCompletedDate: dateKey,
  };

  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export function loadSavedDaily(dateKey: string): SavedDailyRun | null {
  try {
    const raw = localStorage.getItem(DAILY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedDailyRun;
    if (parsed.dateKey !== dateKey) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveDailyProgress(run: SavedDailyRun): void {
  try {
    localStorage.setItem(DAILY_KEY, JSON.stringify(run));
  } catch {
    // ignore
  }
}

export function buildShareText(dateKey: string, results: RoundResult[], isDaily: boolean): string {
  const total = results.reduce((s, r) => s + r.evaluation.score, 0);
  const maxTotal = results.length * 100;
  const header = isDaily
    ? `Hit the Sweet Spot — ${formatDateLabel(dateKey)}`
    : `Hit the Sweet Spot (Practice)`;

  const lines = results.map((r, i) => {
    const popStr = r.answer ? `${r.answer.popularity.toFixed(1)}%` : '—';
    const targetStr = `${r.zone.min}–${r.zone.max}%`;
    return `${i + 1}. ${r.evaluation.emoji} ${String(r.evaluation.score).padStart(3, ' ')}  (${popStr} | target ${targetStr})`;
  });

  return [
    header,
    `Score: ${total} / ${maxTotal} 🎯`,
    '',
    ...lines,
    '',
    'https://rafytaf.github.io/sweet-spot-game/',
  ].join('\n');
}
