import { hashSeed, mulberry32 } from './daily';

export interface BannerTheme {
  id: string;
  name: string;
  accent: string;
  bg: string;
  border: string;
}

export const BANNER_THEMES: BannerTheme[] = [
  {
    id: 'emerald-mist',
    name: 'Emerald Mist',
    accent: '#34d399',
    bg: 'linear-gradient(90deg, rgba(16, 185, 129, 0.18), rgba(16, 185, 129, 0.03) 72%)',
    border: 'rgba(52, 211, 153, 0.34)',
  },
  {
    id: 'midnight-gold',
    name: 'Midnight Gold',
    accent: '#facc15',
    bg: 'linear-gradient(90deg, rgba(250, 204, 21, 0.16), rgba(250, 204, 21, 0.02) 72%)',
    border: 'rgba(250, 204, 21, 0.34)',
  },
  {
    id: 'ocean-slate',
    name: 'Ocean Slate',
    accent: '#38bdf8',
    bg: 'linear-gradient(90deg, rgba(56, 189, 248, 0.17), rgba(56, 189, 248, 0.02) 72%)',
    border: 'rgba(56, 189, 248, 0.34)',
  },
  {
    id: 'amber-dusk',
    name: 'Amber Dusk',
    accent: '#fb923c',
    bg: 'linear-gradient(90deg, rgba(251, 146, 60, 0.17), rgba(251, 146, 60, 0.02) 72%)',
    border: 'rgba(251, 146, 60, 0.34)',
  },
  {
    id: 'violet-haze',
    name: 'Violet Haze',
    accent: '#a78bfa',
    bg: 'linear-gradient(90deg, rgba(167, 139, 250, 0.17), rgba(167, 139, 250, 0.02) 72%)',
    border: 'rgba(167, 139, 250, 0.34)',
  },
  {
    id: 'rose-ember',
    name: 'Rose Ember',
    accent: '#fb7185',
    bg: 'linear-gradient(90deg, rgba(251, 113, 133, 0.16), rgba(251, 113, 133, 0.02) 72%)',
    border: 'rgba(251, 113, 133, 0.32)',
  },
  {
    id: 'mono-carbon',
    name: 'Mono Carbon',
    accent: '#94a3b8',
    bg: 'linear-gradient(90deg, rgba(148, 163, 184, 0.14), rgba(148, 163, 184, 0.02) 72%)',
    border: 'rgba(148, 163, 184, 0.28)',
  },
];

export const AVATAR_OPTIONS = [
  '🎯', '⚡', '🔥', '🦊', '🌊', '🌙',
  '💎', '🏆', '🎸', '🚀', '🍀', '👑',
];

export interface UserProfile {
  handle: string;
  avatar: string;
  bannerId: string;
}

export interface FriendRecord {
  id: string;
  handle: string;
  avatar: string;
  bannerId: string;
  streak: number;
}

export interface FriendDailyStatus extends FriendRecord {
  playedToday: boolean;
  todayScore: number | null;
  todayBullseyes: number;
}

export interface LeaderboardRow {
  rank: number;
  handle: string;
  avatar: string;
  bannerId: string;
  score: number;
  bullseyes: number;
  isUser?: boolean;
  isFriend?: boolean;
}

export interface DailyLeaderboardData {
  topTen: LeaderboardRow[];
  userRow: LeaderboardRow | null;
  userInTopTen: boolean;
  totalPlayers: number;
  friendsRanked: LeaderboardRow[];
  friendsPending: FriendDailyStatus[];
}

const PROFILE_KEY = 'sweetspot_profile_v1';
const FRIENDS_KEY = 'sweetspot_friends_v1';

const DEFAULT_PROFILE: UserProfile = {
  handle: 'You',
  avatar: '🎯',
  bannerId: 'emerald-mist',
};

const SEEDED_FRIENDS: FriendRecord[] = [
  { id: 'jordan_d', handle: 'jordan_d', avatar: '🌊', bannerId: 'ocean-slate', streak: 9 },
  { id: 'chone', handle: 'chone', avatar: '🔥', bannerId: 'amber-dusk', streak: 6 },
  { id: 'mike_v', handle: 'mike_v', avatar: '⚡', bannerId: 'midnight-gold', streak: 12 },
  { id: 'sara_k', handle: 'sara_k', avatar: '🌙', bannerId: 'violet-haze', streak: 4 },
  { id: 'devon_r', handle: 'devon_r', avatar: '🦊', bannerId: 'rose-ember', streak: 3 },
];

const GLOBAL_HANDLES = [
  'nora_m', 'kyle.gg', 'tessa_v', 'darius99', 'milo_k', 'claire_b',
  'jaxon_p', 'priya_s', 'owen.tx', 'elena_r', 'marcus_w', 'hannah_l',
  'leo_c', 'zoe_f', 'samir_d', 'maya_h', 'carter_n', 'ava.nyc',
  'ethan_g', 'chloe_t', 'lucas_m', 'sofia_p', 'noah_b', 'ruby_j',
];

export function getBannerTheme(id: string): BannerTheme {
  return BANNER_THEMES.find((b) => b.id === id) ?? BANNER_THEMES[0];
}

export function loadProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserProfile>;
      return {
        handle: (parsed.handle || DEFAULT_PROFILE.handle).trim().slice(0, 20) || 'You',
        avatar: parsed.avatar || DEFAULT_PROFILE.avatar,
        bannerId: parsed.bannerId || DEFAULT_PROFILE.bannerId,
      };
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_PROFILE };
}

export function saveProfile(profile: UserProfile): UserProfile {
  const clean: UserProfile = {
    handle: profile.handle.trim().slice(0, 20) || 'You',
    avatar: profile.avatar || '🎯',
    bannerId: getBannerTheme(profile.bannerId).id,
  };
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(clean));
  } catch {
    // ignore
  }
  return clean;
}

export function loadFriends(): FriendRecord[] {
  try {
    const raw = localStorage.getItem(FRIENDS_KEY);
    if (raw) return JSON.parse(raw) as FriendRecord[];
  } catch {
    // ignore
  }
  return SEEDED_FRIENDS.map((f) => ({ ...f }));
}

export function saveFriends(friends: FriendRecord[]): void {
  try {
    localStorage.setItem(FRIENDS_KEY, JSON.stringify(friends));
  } catch {
    // ignore
  }
}

export function normalizeHandle(raw: string): string {
  return raw
    .trim()
    .replace(/^@+/, '')
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .slice(0, 20);
}

export function createFriendRecord(rawHandle: string): FriendRecord | null {
  const handle = normalizeHandle(rawHandle);
  if (!handle) return null;
  const rng = mulberry32(hashSeed(`friend-profile:${handle.toLowerCase()}`));
  const avatar = AVATAR_OPTIONS[Math.floor(rng() * AVATAR_OPTIONS.length)];
  const banner = BANNER_THEMES[Math.floor(rng() * BANNER_THEMES.length)];
  const streak = 1 + Math.floor(rng() * 14);
  return {
    id: handle.toLowerCase(),
    handle,
    avatar,
    bannerId: banner.id,
    streak,
  };
}

export function getFriendsDailyStatus(dateKey: string, friends: FriendRecord[]): FriendDailyStatus[] {
  return friends.map((f, idx) => {
    const rng = mulberry32(hashSeed(`friend-daily:${dateKey}:${f.id}`));
    // ~80% of friends have already completed today's run; keep at least one pending occasionally
    const playedToday = idx === friends.length - 1 && friends.length >= 4 ? rng() > 0.55 : rng() > 0.14;
    if (!playedToday) {
      return {
        ...f,
        playedToday: false,
        todayScore: null,
        todayBullseyes: 0,
      };
    }
    // Realistic daily score out of 500 (roughly 325 to 476)
    const base = 330 + Math.floor(rng() * 138);
    const bullseyes = base >= 455 ? 2 : base >= 410 ? (rng() > 0.45 ? 1 : 0) : 0;
    return {
      ...f,
      playedToday: true,
      todayScore: Math.min(492, base),
      todayBullseyes: bullseyes,
    };
  });
}

function compareRows(a: { score: number; bullseyes: number; handle: string }, b: { score: number; bullseyes: number; handle: string }): number {
  if (b.score !== a.score) return b.score - a.score;
  if (b.bullseyes !== a.bullseyes) return b.bullseyes - a.bullseyes;
  return a.handle.localeCompare(b.handle);
}

export function buildDailyLeaderboard(
  dateKey: string,
  profile: UserProfile,
  userDailyScore: number | null,
  userDailyBullseyes: number,
  friends: FriendRecord[]
): DailyLeaderboardData {
  const rng = mulberry32(hashSeed(`global-daily-lb:${dateKey}`));
  const totalSimulated = 240;

  // Build realistic Top 12 global contenders (scores ~448 to 494)
  const shuffledHandles = [...GLOBAL_HANDLES];
  for (let i = shuffledHandles.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffledHandles[i], shuffledHandles[j]] = [shuffledHandles[j], shuffledHandles[i]];
  }

  const topContenders: Omit<LeaderboardRow, 'rank'>[] = [];
  let cursor = 493 - Math.floor(rng() * 5);
  for (let i = 0; i < 12; i++) {
    const handle = shuffledHandles[i];
    const avatar = AVATAR_OPTIONS[Math.floor(rng() * AVATAR_OPTIONS.length)];
    const banner = BANNER_THEMES[Math.floor(rng() * BANNER_THEMES.length)];
    const score = Math.max(430, cursor);
    const bullseyes = score >= 485 ? 3 : score >= 468 ? 2 : score >= 448 ? 1 : 0;
    topContenders.push({
      handle,
      avatar,
      bannerId: banner.id,
      score,
      bullseyes,
    });
    cursor -= 2 + Math.floor(rng() * 5);
  }

  // Generate remaining simulated field scores (rank 13..240) for realistic user rank calculation
  const fieldScores: { score: number; bullseyes: number }[] = [];
  for (let i = 12; i < totalSimulated; i++) {
    // Bell-ish distribution centered around ~365
    const u = (rng() + rng() + rng()) / 3;
    const score = Math.max(110, Math.min(444, Math.round(160 + u * 310)));
    const bullseyes = score >= 420 && rng() > 0.65 ? 1 : 0;
    fieldScores.push({ score, bullseyes });
  }

  // Friends daily status
  const friendStatuses = getFriendsDailyStatus(dateKey, friends);
  const friendsPlayed = friendStatuses.filter((f) => f.playedToday && f.todayScore !== null);
  const friendsPending = friendStatuses.filter((f) => !f.playedToday);

  // Merge user into global field if they completed today's daily
  let userRow: LeaderboardRow | null = null;
  let userInTopTen = false;
  let topTen: LeaderboardRow[];
  const totalPlayers = totalSimulated + (userDailyScore !== null ? 1 : 0);

  if (userDailyScore !== null) {
    const userEntry: Omit<LeaderboardRow, 'rank'> = {
      handle: profile.handle,
      avatar: profile.avatar,
      bannerId: profile.bannerId,
      score: userDailyScore,
      bullseyes: userDailyBullseyes,
      isUser: true,
    };

    // Count how many players in topContenders + fieldScores beat the user
    let betterCount = 0;
    for (const c of topContenders) {
      if (compareRows(c, userEntry) < 0) betterCount++;
    }
    for (const fs of fieldScores) {
      if (fs.score > userEntry.score || (fs.score === userEntry.score && fs.bullseyes > userEntry.bullseyes)) {
        betterCount++;
      }
    }
    const userRank = betterCount + 1;
    userRow = { ...userEntry, rank: userRank };

    const mergedTop = [...topContenders, userEntry]
      .sort(compareRows)
      .slice(0, 10)
      .map((r, idx) => ({ ...r, rank: idx + 1 }));

    topTen = mergedTop;
    userInTopTen = mergedTop.some((r) => r.isUser);
  } else {
    topTen = [...topContenders]
      .sort(compareRows)
      .slice(0, 10)
      .map((r, idx) => ({ ...r, rank: idx + 1 }));
  }

  // Build Friends-only ranked board
  const friendsPool: Omit<LeaderboardRow, 'rank'>[] = friendsPlayed.map((f) => ({
    handle: f.handle,
    avatar: f.avatar,
    bannerId: f.bannerId,
    score: f.todayScore!,
    bullseyes: f.todayBullseyes,
    isFriend: true,
  }));

  if (userDailyScore !== null) {
    friendsPool.push({
      handle: profile.handle,
      avatar: profile.avatar,
      bannerId: profile.bannerId,
      score: userDailyScore,
      bullseyes: userDailyBullseyes,
      isUser: true,
    });
  }

  const friendsRanked: LeaderboardRow[] = friendsPool
    .sort(compareRows)
    .map((r, idx) => ({ ...r, rank: idx + 1 }));

  return {
    topTen,
    userRow,
    userInTopTen,
    totalPlayers,
    friendsRanked,
    friendsPending,
  };
}
