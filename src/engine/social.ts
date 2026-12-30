import {
  DEFAULT_EQUIPPED,
  getCosmeticsBySlot,
  type CosmeticSlot,
} from './cosmetics';
import { hashSeed, mulberry32 } from './daily';

export interface BannerTheme {
  id: string;
  name: string;
  bg: string;
  border: string;
  accent: string;
}

export const BANNER_THEMES: BannerTheme[] = [
  {
    id: 'slate',
    name: 'Slate',
    bg: 'rgba(25, 34, 53, 0.72)',
    border: 'rgba(148, 163, 184, 0.18)',
    accent: '#94a3b8',
  },
  {
    id: 'emerald',
    name: 'Emerald',
    bg: 'linear-gradient(90deg, rgba(16, 185, 129, 0.14), rgba(25, 34, 53, 0.72) 72%)',
    border: 'rgba(16, 185, 129, 0.3)',
    accent: '#34d399',
  },
  {
    id: 'gold',
    name: 'Gold',
    bg: 'linear-gradient(90deg, rgba(250, 204, 21, 0.14), rgba(25, 34, 53, 0.72) 72%)',
    border: 'rgba(250, 204, 21, 0.3)',
    accent: '#facc15',
  },
  {
    id: 'sky',
    name: 'Sky',
    bg: 'linear-gradient(90deg, rgba(56, 189, 248, 0.14), rgba(25, 34, 53, 0.72) 72%)',
    border: 'rgba(56, 189, 248, 0.3)',
    accent: '#38bdf8',
  },
  {
    id: 'amber',
    name: 'Amber',
    bg: 'linear-gradient(90deg, rgba(245, 158, 11, 0.14), rgba(25, 34, 53, 0.72) 72%)',
    border: 'rgba(245, 158, 11, 0.3)',
    accent: '#fbbf24',
  },
  {
    id: 'rose',
    name: 'Rose',
    bg: 'linear-gradient(90deg, rgba(244, 63, 94, 0.14), rgba(25, 34, 53, 0.72) 72%)',
    border: 'rgba(244, 63, 94, 0.3)',
    accent: '#fb7185',
  },
];

export const AVATAR_OPTIONS = ['✈️', '🎯', '🦅', '⚡', '👑', '🧭', '🛰️', '🔥', '🚀', '🌟'];

export interface UserProfile {
  handle: string;
  avatar: string;
  bannerId: string;
  equipped: Record<CosmeticSlot, string>;
}

export interface FriendRecord {
  id: string;
  handle: string;
  avatar: string;
  bannerId: string;
  streak: number;
  titleId?: string;
  avatarId?: string;
  borderId?: string;
  planeSkinId?: string;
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
  titleId?: string;
  avatarId?: string;
  borderId?: string;
  planeSkinId?: string;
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

export const DEFAULT_PROFILE: UserProfile = {
  handle: 'You',
  avatar: '✈️',
  bannerId: 'emerald',
  equipped: { ...DEFAULT_EQUIPPED },
};

const SEEDED_FRIENDS: FriendRecord[] = [
  {
    id: 'maya',
    handle: 'Maya',
    avatar: '🦊',
    bannerId: 'sky',
    streak: 6,
    titleId: 'title_needle',
    avatarId: 'avatar_helmet',
    borderId: 'border_horizon',
    planeSkinId: 'skin_cobalt',
  },
  {
    id: 'devon',
    handle: 'Devon',
    avatar: '⚡',
    bannerId: 'gold',
    streak: 11,
    titleId: 'title_deadcenter',
    avatarId: 'avatar_sonic',
    borderId: 'border_solar',
    planeSkinId: 'skin_goldwing',
  },
  {
    id: 'kai',
    handle: 'Kai',
    avatar: '🧭',
    bannerId: 'amber',
    streak: 4,
    titleId: 'title_cloudchaser',
    avatarId: 'avatar_radar',
    borderId: 'border_emerald',
    planeSkinId: 'skin_viper',
  },
  {
    id: 'sienna',
    handle: 'Sienna',
    avatar: '🌿',
    bannerId: 'rose',
    streak: 9,
    titleId: 'title_mach1',
    avatarId: 'avatar_compass',
    borderId: 'border_plasma',
    planeSkinId: 'skin_phantom',
  },
];

const GLOBAL_HANDLES = [
  'NoraK', 'Veloce', 'TobyM', 'Cleo', 'JulesW', 'Rico', 'MinaS', 'Bram',
  'ZaraP', 'Ollie', 'Kieran', 'Tessa', 'Arjun', 'Luka', 'Hana', 'Miles',
  'Pia', 'Soren', 'Dante', 'Freya', 'Cam', 'Nadia', 'Gabe', 'Iris',
  'Owen', 'Elena', 'Theo', 'Remi',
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
        handle: parsed.handle?.trim() || DEFAULT_PROFILE.handle,
        avatar: parsed.avatar || DEFAULT_PROFILE.avatar,
        bannerId: parsed.bannerId || DEFAULT_PROFILE.bannerId,
        equipped: {
          ...DEFAULT_EQUIPPED,
          ...(parsed.equipped ?? {}),
        },
      };
    }
  } catch {
    // ignore
  }
  return {
    ...DEFAULT_PROFILE,
    equipped: { ...DEFAULT_EQUIPPED },
  };
}

export function saveProfile(profile: UserProfile): UserProfile {
  const clean: UserProfile = {
    handle: profile.handle.trim().slice(0, 20) || 'You',
    avatar: profile.avatar || '✈️',
    bannerId: getBannerTheme(profile.bannerId).id,
    equipped: {
      ...DEFAULT_EQUIPPED,
      ...(profile.equipped ?? {}),
    },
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
  const titles = getCosmeticsBySlot('title');
  const avatars = getCosmeticsBySlot('avatar');
  const borders = getCosmeticsBySlot('border');
  const skins = getCosmeticsBySlot('planeSkin');
  const streak = 1 + Math.floor(rng() * 14);
  return {
    id: handle.toLowerCase(),
    handle,
    avatar,
    bannerId: banner.id,
    streak,
    titleId: titles[Math.floor(rng() * titles.length)].id,
    avatarId: avatars[Math.floor(rng() * avatars.length)].id,
    borderId: borders[Math.floor(rng() * borders.length)].id,
    planeSkinId: skins[Math.floor(rng() * skins.length)].id,
  };
}

export function getFriendsDailyStatus(dateKey: string, friends: FriendRecord[] = []): FriendDailyStatus[] {
  return friends.map((f, idx) => {
    const rng = mulberry32(hashSeed(`friend-daily:${dateKey}:${f.id}`));
    const playedToday = idx === friends.length - 1 && friends.length >= 3 ? rng() > 0.35 : rng() > 0.14;
    if (!playedToday) {
      return {
        ...f,
        playedToday: false,
        todayScore: null,
        todayBullseyes: 0,
      };
    }
    const base = 305 + Math.floor((rng() + rng()) * 88);
    const todayScore = Math.min(492, Math.max(210, base));
    const todayBullseyes = todayScore >= 460 ? 2 : todayScore >= 415 && rng() > 0.45 ? 1 : 0;
    return {
      ...f,
      playedToday: true,
      todayScore,
      todayBullseyes,
    };
  });
}

function compareRows(
  a: { score: number; bullseyes: number; handle: string },
  b: { score: number; bullseyes: number; handle: string }
): number {
  if (b.score !== a.score) return b.score - a.score;
  if (b.bullseyes !== a.bullseyes) return b.bullseyes - a.bullseyes;
  return a.handle.localeCompare(b.handle);
}

export interface BuildLeaderboardParams {
  dateKey: string;
  profile: Pick<UserProfile, 'handle' | 'avatar' | 'bannerId'> & { equipped?: Partial<Record<CosmeticSlot, string>> };
  userDailyScore: number | null;
  userDailyBullseyes: number;
  friends?: FriendRecord[];
}

export function buildDailyLeaderboard(params: BuildLeaderboardParams): DailyLeaderboardData;
export function buildDailyLeaderboard(
  dateKey: string,
  profile: Pick<UserProfile, 'handle' | 'avatar' | 'bannerId'> & { equipped?: Partial<Record<CosmeticSlot, string>> },
  userDailyScore: number | null,
  userDailyBullseyes: number,
  friends?: FriendRecord[]
): DailyLeaderboardData;
export function buildDailyLeaderboard(
  first: BuildLeaderboardParams | string,
  pProfile?: Pick<UserProfile, 'handle' | 'avatar' | 'bannerId'> & { equipped?: Partial<Record<CosmeticSlot, string>> },
  pScore?: number | null,
  pBullseyes?: number,
  pFriends?: FriendRecord[]
): DailyLeaderboardData {
  const { dateKey, profile, userDailyScore, userDailyBullseyes, friends = [] } =
    typeof first === 'string'
      ? {
          dateKey: first,
          profile: pProfile ?? DEFAULT_PROFILE,
          userDailyScore: pScore ?? null,
          userDailyBullseyes: pBullseyes ?? 0,
          friends: pFriends ?? [],
        }
      : first;
  const rng = mulberry32(hashSeed(`daily-leaderboard-v1:${dateKey}`));

  const totalSimulated = 148 + Math.floor(rng() * 90);
  const friendsStatus = getFriendsDailyStatus(dateKey, friends);
  const friendsPlayed = friendsStatus.filter((f) => f.playedToday && f.todayScore !== null);
  const friendsPending = friendsStatus.filter((f) => !f.playedToday);

  const titles = getCosmeticsBySlot('title');
  const avatars = getCosmeticsBySlot('avatar');
  const borders = getCosmeticsBySlot('border');
  const skins = getCosmeticsBySlot('planeSkin');

  const shuffled = [...GLOBAL_HANDLES];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const topContenders: Omit<LeaderboardRow, 'rank'>[] = [];
  for (let i = 0; i < 16; i++) {
    const handle = shuffled[i];
    const score = Math.min(496, Math.round(486 - i * 4.5 - rng() * 6));
    const bullseyes = score >= 475 ? 2 + (rng() > 0.65 ? 1 : 0) : score >= 445 ? 1 + (rng() > 0.6 ? 1 : 0) : rng() > 0.5 ? 1 : 0;
    const avatar = AVATAR_OPTIONS[Math.floor(rng() * AVATAR_OPTIONS.length)];
    const banner = BANNER_THEMES[Math.floor(rng() * BANNER_THEMES.length)];
    topContenders.push({
      handle,
      avatar,
      bannerId: banner.id,
      score,
      bullseyes,
      titleId: titles[Math.min(titles.length - 1, Math.floor(rng() * titles.length))].id,
      avatarId: avatars[Math.floor(rng() * avatars.length)].id,
      borderId: borders[Math.min(borders.length - 1, i < 3 ? borders.length - 1 : Math.floor(rng() * borders.length))].id,
      planeSkinId: skins[Math.floor(rng() * skins.length)].id,
    });
  }

  for (const f of friendsPlayed) {
    topContenders.push({
      handle: f.handle,
      avatar: f.avatar,
      bannerId: f.bannerId,
      score: f.todayScore!,
      bullseyes: f.todayBullseyes,
      isFriend: true,
      titleId: f.titleId,
      avatarId: f.avatarId,
      borderId: f.borderId,
      planeSkinId: f.planeSkinId,
    });
  }

  const remainingFieldCount = Math.max(0, totalSimulated - topContenders.length);
  const fieldScores: { score: number; bullseyes: number }[] = [];
  for (let i = 0; i < remainingFieldCount; i++) {
    const bell = (rng() + rng() + rng()) / 3;
    const score = Math.max(85, Math.min(448, Math.round(115 + bell * 325)));
    const bullseyes = score >= 410 && rng() > 0.65 ? 1 : 0;
    fieldScores.push({ score, bullseyes });
  }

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
      titleId: profile.equipped?.title,
      avatarId: profile.equipped?.avatar,
      borderId: profile.equipped?.border,
      planeSkinId: profile.equipped?.planeSkin,
    };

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

  const friendsPool: Omit<LeaderboardRow, 'rank'>[] = friendsPlayed.map((f) => ({
    handle: f.handle,
    avatar: f.avatar,
    bannerId: f.bannerId,
    score: f.todayScore!,
    bullseyes: f.todayBullseyes,
    isFriend: true,
    titleId: f.titleId,
    avatarId: f.avatarId,
    borderId: f.borderId,
    planeSkinId: f.planeSkinId,
  }));

  if (userDailyScore !== null) {
    friendsPool.push({
      handle: profile.handle,
      avatar: profile.avatar,
      bannerId: profile.bannerId,
      score: userDailyScore,
      bullseyes: userDailyBullseyes,
      isUser: true,
      titleId: profile.equipped?.title,
      avatarId: profile.equipped?.avatar,
      borderId: profile.equipped?.border,
      planeSkinId: profile.equipped?.planeSkin,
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
