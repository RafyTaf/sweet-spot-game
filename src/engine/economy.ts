import {
  COSMETIC_BY_ID,
  COSMETIC_CATALOG,
  RARITY_META,
  getStarterCosmeticIds,
  type CosmeticItem,
  type Rarity,
} from './cosmetics';
import { hashSeed, mulberry32 } from './daily';

export interface OwnedCrate {
  id: string;
  rarity: Rarity;
  source: 'daily' | 'sortie' | 'shop';
  earnedAt: string;
}

export interface AuctionListing {
  id: string;
  itemId: string;
  sellerHandle: string;
  price: number;
  isUserListing: boolean;
  createdAt: number;
  expiresAt: number;
}

export interface MarketSaleNotification {
  id: string;
  itemId: string;
  buyerHandle: string;
  price: number;
  soldAt: number;
}

export interface EconomyState {
  credits: number;
  ownedCounts: Record<string, number>;
  crates: OwnedCrate[];
  listings: AuctionListing[];
  recentSales: MarketSaleNotification[];
  marketDayKey: string;
}

export interface CrateRollResult {
  item: CosmeticItem;
  isNew: boolean;
  newCount: number;
  bonusCredits: number;
}

export interface RunRewardSummary {
  creditsEarned: number;
  crate: OwnedCrate;
}

/**
 * Clean storage abstraction so a real shared backend (Supabase / Firebase / API)
 * can replace LocalStorage without changing any UI code.
 */
export interface MarketAdapter {
  load(dateKey: string): EconomyState;
  save(state: EconomyState): void;
}

const ECONOMY_KEY = 'sweetspot_economy_v1';
const STARTING_CREDITS = 300;

const NPC_SELLERS = [
  'SkylineVex',
  'TurboMaverick',
  'NovaSlipstream',
  'AeroKestrel',
  'JetstreamJules',
  'CloudNineKai',
  'MachThreeMilo',
  'ValkyrieNora',
  'RadarRico',
  'ApexHangar',
];

const CRATE_ODDS: Record<Rarity, Record<Rarity, number>> = {
  common: { common: 0.62, uncommon: 0.28, rare: 0.08, epic: 0.018, legendary: 0.002 },
  uncommon: { common: 0.25, uncommon: 0.48, rare: 0.20, epic: 0.06, legendary: 0.01 },
  rare: { common: 0.08, uncommon: 0.26, rare: 0.44, epic: 0.17, legendary: 0.05 },
  epic: { common: 0.0, uncommon: 0.10, rare: 0.30, epic: 0.44, legendary: 0.16 },
  legendary: { common: 0.0, uncommon: 0.0, rare: 0.16, epic: 0.38, legendary: 0.46 },
};

export function getCrateOdds(rarity: Rarity): Record<Rarity, number> {
  return CRATE_ODDS[rarity];
}

function buildStarterCounts(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const id of getStarterCosmeticIds()) {
    counts[id] = 1;
  }
  return counts;
}

export function generateNpcListings(dateKey: string, salt = 0): AuctionListing[] {
  const rng = mulberry32(hashSeed(`sweetspot-auction:${dateKey}:${salt}`));
  const nonStarter = COSMETIC_CATALOG.filter((c) => !c.starter);
  const pool = [...nonStarter];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const chosen = pool.slice(0, 10);
  const now = Date.now();

  return chosen.map((item, idx) => {
    const base = RARITY_META[item.rarity].suggestedPrice;
    // Vary price between 80% and 125% of suggested value, rounded to nearest 5
    const mult = 0.8 + rng() * 0.45;
    const price = Math.max(25, Math.round((base * mult) / 5) * 5);
    const sellerHandle = NPC_SELLERS[Math.floor(rng() * NPC_SELLERS.length)];
    const hoursLeft = 2 + Math.floor(rng() * 18);
    return {
      id: `npc-${dateKey}-${salt}-${idx}-${item.id}`,
      itemId: item.id,
      sellerHandle,
      price,
      isUserListing: false,
      createdAt: now - Math.floor(rng() * 3600_000),
      expiresAt: now + hoursLeft * 3600_000,
    };
  });
}

function createInitialEconomy(dateKey: string): EconomyState {
  return {
    credits: STARTING_CREDITS,
    ownedCounts: buildStarterCounts(),
    crates: [],
    listings: generateNpcListings(dateKey, 0),
    recentSales: [],
    marketDayKey: dateKey,
  };
}

export const localMarketAdapter: MarketAdapter = {
  load(dateKey: string): EconomyState {
    try {
      const raw = localStorage.getItem(ECONOMY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<EconomyState>;
        const starterCounts = buildStarterCounts();
        const ownedCounts: Record<string, number> = {
          ...starterCounts,
          ...(parsed.ownedCounts ?? {}),
        };
        // Ensure starters are always at least 1
        for (const id of Object.keys(starterCounts)) {
          if (!ownedCounts[id] || ownedCounts[id] < 1) ownedCounts[id] = 1;
        }
        const userListings = (parsed.listings ?? []).filter((l) => l.isUserListing);
        let listings = parsed.listings ?? [];
        if (parsed.marketDayKey !== dateKey || listings.filter((l) => !l.isUserListing).length === 0) {
          listings = [...userListings, ...generateNpcListings(dateKey, 0)];
        }
        return {
          credits: typeof parsed.credits === 'number' ? parsed.credits : STARTING_CREDITS,
          ownedCounts,
          crates: Array.isArray(parsed.crates) ? parsed.crates : [],
          listings,
          recentSales: Array.isArray(parsed.recentSales) ? parsed.recentSales.slice(0, 10) : [],
          marketDayKey: dateKey,
        };
      }
    } catch {
      // ignore corrupted storage
    }
    return createInitialEconomy(dateKey);
  },

  save(state: EconomyState): void {
    try {
      localStorage.setItem(ECONOMY_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  },
};

export function rollCrateItem(crateRarity: Rarity, rng: () => number = Math.random): CosmeticItem {
  const odds = CRATE_ODDS[crateRarity];
  const roll = rng();
  let acc = 0;
  let pickedRarity: Rarity = crateRarity;
  for (const r of ['common', 'uncommon', 'rare', 'epic', 'legendary'] as Rarity[]) {
    acc += odds[r];
    if (roll <= acc) {
      pickedRarity = r;
      break;
    }
  }

  // Prefer non-starter items of the rolled rarity; fall back to any item of that rarity
  let pool = COSMETIC_CATALOG.filter((c) => c.rarity === pickedRarity && !c.starter);
  if (pool.length === 0) {
    pool = COSMETIC_CATALOG.filter((c) => c.rarity === pickedRarity);
  }
  return pool[Math.floor(rng() * pool.length)];
}

export function computeRunRewards(params: {
  totalScore: number;
  bullseyes: number;
  finalRarity: Rarity;
  mode: 'daily' | 'sortie';
}): RunRewardSummary {
  const rarityBonus = RARITY_META[params.finalRarity].rank * 25;
  const baseCredits = Math.max(25, Math.round(params.totalScore * 0.22));
  const bullseyeBonus = params.bullseyes * 20;
  const modeBonus = params.mode === 'daily' ? 35 : 15;
  const creditsEarned = baseCredits + bullseyeBonus + rarityBonus + modeBonus;

  const crate: OwnedCrate = {
    id: `crate-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    rarity: params.finalRarity,
    source: params.mode,
    earnedAt: new Date().toISOString(),
  };

  return { creditsEarned, crate };
}

export function openCrateFromState(
  state: EconomyState,
  crateId: string
): { nextState: EconomyState; result: CrateRollResult } | null {
  const idx = state.crates.findIndex((c) => c.id === crateId);
  if (idx === -1) return null;
  const crate = state.crates[idx];
  const item = rollCrateItem(crate.rarity);
  const prevCount = state.ownedCounts[item.id] ?? 0;
  const isNew = prevCount === 0;
  const newCount = prevCount + 1;
  // Duplicate items stay in inventory so you can sell them on the Auction House, plus a small credit bonus
  const bonusCredits = isNew ? 0 : Math.round(RARITY_META[item.rarity].suggestedPrice * 0.15);

  const nextCrates = [...state.crates];
  nextCrates.splice(idx, 1);

  const nextState: EconomyState = {
    ...state,
    credits: state.credits + bonusCredits,
    ownedCounts: {
      ...state.ownedCounts,
      [item.id]: newCount,
    },
    crates: nextCrates,
  };

  return {
    nextState,
    result: { item, isNew, newCount, bonusCredits },
  };
}

export function buyShopCrate(
  state: EconomyState,
  rarity: Rarity
): { nextState: EconomyState; crate: OwnedCrate } | null {
  const price = RARITY_META[rarity].cratePrice;
  if (state.credits < price) return null;
  const crate: OwnedCrate = {
    id: `crate-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    rarity,
    source: 'shop',
    earnedAt: new Date().toISOString(),
  };
  return {
    nextState: {
      ...state,
      credits: state.credits - price,
      crates: [crate, ...state.crates],
    },
    crate,
  };
}

export function buyAuctionListing(
  state: EconomyState,
  listingId: string
): { nextState: EconomyState; item: CosmeticItem } | null {
  const listing = state.listings.find((l) => l.id === listingId);
  if (!listing || listing.isUserListing) return null;
  if (state.credits < listing.price) return null;
  const item = COSMETIC_BY_ID[listing.itemId];
  if (!item) return null;

  return {
    nextState: {
      ...state,
      credits: state.credits - listing.price,
      ownedCounts: {
        ...state.ownedCounts,
        [item.id]: (state.ownedCounts[item.id] ?? 0) + 1,
      },
      listings: state.listings.filter((l) => l.id !== listingId),
    },
    item,
  };
}

export function createUserListing(
  state: EconomyState,
  itemId: string,
  price: number,
  sellerHandle: string
): EconomyState | null {
  const item = COSMETIC_BY_ID[itemId];
  if (!item) return null;
  const owned = state.ownedCounts[itemId] ?? 0;
  // Starter items require >1 copy to list (so you never lose your base fallback)
  const minKeep = item.starter ? 1 : 0;
  if (owned <= minKeep) return null;
  const cleanPrice = Math.max(10, Math.min(99999, Math.round(price)));

  const now = Date.now();
  const listing: AuctionListing = {
    id: `user-${now}-${Math.random().toString(36).slice(2, 6)}`,
    itemId,
    sellerHandle,
    price: cleanPrice,
    isUserListing: true,
    createdAt: now,
    expiresAt: now + 24 * 3600_000,
  };

  return {
    ...state,
    ownedCounts: {
      ...state.ownedCounts,
      [itemId]: owned - 1,
    },
    listings: [listing, ...state.listings],
  };
}

export function cancelUserListing(state: EconomyState, listingId: string): EconomyState | null {
  const listing = state.listings.find((l) => l.id === listingId && l.isUserListing);
  if (!listing) return null;
  return {
    ...state,
    ownedCounts: {
      ...state.ownedCounts,
      [listing.itemId]: (state.ownedCounts[listing.itemId] ?? 0) + 1,
    },
    listings: state.listings.filter((l) => l.id !== listingId),
  };
}

/**
 * Simulates NPC market buyers purchasing fairly-priced player listings.
 * Returns updated state and any new sales that just cleared.
 */
export function simulateMarketActivity(
  state: EconomyState,
  rng: () => number = Math.random
): { nextState: EconomyState; newSales: MarketSaleNotification[] } {
  const newSales: MarketSaleNotification[] = [];
  const remainingListings: AuctionListing[] = [];
  let addedCredits = 0;

  for (const listing of state.listings) {
    if (!listing.isUserListing) {
      remainingListings.push(listing);
      continue;
    }
    const item = COSMETIC_BY_ID[listing.itemId];
    const suggested = item ? RARITY_META[item.rarity].suggestedPrice : 100;
    const ratio = listing.price / Math.max(1, suggested);

    // Higher chance to sell when priced at or below suggested market value
    let sellChance = 0.08;
    if (ratio <= 0.9) sellChance = 0.85;
    else if (ratio <= 1.15) sellChance = 0.65;
    else if (ratio <= 1.4) sellChance = 0.32;

    if (rng() < sellChance) {
      const buyer = NPC_SELLERS[Math.floor(rng() * NPC_SELLERS.length)];
      addedCredits += listing.price;
      newSales.push({
        id: `sale-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        itemId: listing.itemId,
        buyerHandle: buyer,
        price: listing.price,
        soldAt: Date.now(),
      });
    } else {
      remainingListings.push(listing);
    }
  }

  if (newSales.length === 0) {
    return { nextState: state, newSales: [] };
  }

  return {
    nextState: {
      ...state,
      credits: state.credits + addedCredits,
      listings: remainingListings,
      recentSales: [...newSales, ...state.recentSales].slice(0, 10),
    },
    newSales,
  };
}
