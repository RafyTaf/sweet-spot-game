import type { ScoreTier } from './scoring';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type CosmeticSlot =
  | 'planeSkin'
  | 'title'
  | 'avatar'
  | 'border'
  | 'contrail'
  | 'effect';

export interface RarityMeta {
  id: Rarity;
  rank: number;
  label: string;
  color: string;
  glow: string;
  bg: string;
  border: string;
  crateName: string;
  cratePrice: number;
  suggestedPrice: number;
}

export const RARITY_ORDER: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

export const RARITY_META: Record<Rarity, RarityMeta> = {
  common: {
    id: 'common',
    rank: 0,
    label: 'Common',
    color: '#94a3b8',
    glow: 'rgba(148, 163, 184, 0.42)',
    bg: 'rgba(148, 163, 184, 0.12)',
    border: 'rgba(148, 163, 184, 0.38)',
    crateName: 'Cargo Drop',
    cratePrice: 120,
    suggestedPrice: 80,
  },
  uncommon: {
    id: 'uncommon',
    rank: 1,
    label: 'Uncommon',
    color: '#22c55e',
    glow: 'rgba(34, 197, 94, 0.52)',
    bg: 'rgba(34, 197, 94, 0.14)',
    border: 'rgba(34, 197, 94, 0.45)',
    crateName: 'Tactical Drop',
    cratePrice: 220,
    suggestedPrice: 175,
  },
  rare: {
    id: 'rare',
    rank: 2,
    label: 'Rare',
    color: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.58)',
    bg: 'rgba(56, 189, 248, 0.15)',
    border: 'rgba(56, 189, 248, 0.5)',
    crateName: 'Aero Vault',
    cratePrice: 380,
    suggestedPrice: 340,
  },
  epic: {
    id: 'epic',
    rank: 3,
    label: 'Epic',
    color: '#a855f7',
    glow: 'rgba(168, 85, 247, 0.62)',
    bg: 'rgba(168, 85, 247, 0.16)',
    border: 'rgba(168, 85, 247, 0.55)',
    crateName: 'Stratosphere Crate',
    cratePrice: 650,
    suggestedPrice: 620,
  },
  legendary: {
    id: 'legendary',
    rank: 4,
    label: 'Legendary',
    color: '#facc15',
    glow: 'rgba(250, 204, 21, 0.7)',
    bg: 'rgba(250, 204, 21, 0.17)',
    border: 'rgba(250, 204, 21, 0.65)',
    crateName: 'Apex Airlift',
    cratePrice: 1100,
    suggestedPrice: 1150,
  },
};

export interface PlaneSkinVisual {
  bodyColor: string;
  wingColor: string;
  accentColor: string;
  cockpitColor: string;
  engineGlow: string;
  shape: 'classic' | 'delta' | 'interceptor' | 'phantom' | 'goldwing' | 'void';
}

export interface ContrailVisual {
  primary: string;
  secondary: string;
  style: 'vapor' | 'ion' | 'ribbon' | 'sparkle' | 'plasma';
}

export interface BorderVisual {
  cssBorder: string;
  cssGlow: string;
  animated?: boolean;
}

export interface AvatarVisual {
  icon: string;
  bg: string;
  accent: string;
  glyph: 'wings' | 'radar' | 'helmet' | 'compass' | 'sonic' | 'eagle' | 'crown' | 'comet';
}

export interface EffectVisual {
  ringColor: string;
  particleColors: string[];
  style: 'vapor' | 'sonic' | 'sparks' | 'lightning' | 'supernova';
}

export interface CosmeticItem {
  id: string;
  slot: CosmeticSlot;
  name: string;
  rarity: Rarity;
  description: string;
  starter?: boolean;
  planeSkin?: PlaneSkinVisual;
  titleText?: string;
  avatar?: AvatarVisual;
  border?: BorderVisual;
  contrail?: ContrailVisual;
  effect?: EffectVisual;
}

export const SLOT_LABELS: Record<CosmeticSlot, { label: string; icon: string }> = {
  planeSkin: { label: 'Plane Skin', icon: '✈️' },
  title: { label: 'Title', icon: '🏷️' },
  avatar: { label: 'Pilot Pic', icon: '🪪' },
  border: { label: 'Border', icon: '🖼️' },
  contrail: { label: 'Contrail', icon: '💨' },
  effect: { label: 'Burst FX', icon: '⚡' },
};

export const COSMETIC_CATALOG: CosmeticItem[] = [
  // ===== PLANE SKINS =====
  {
    id: 'skin_cadet',
    slot: 'planeSkin',
    name: 'Skyline Cadet',
    rarity: 'common',
    description: 'Clean white-and-slate fuselage built for steady cruising.',
    starter: true,
    planeSkin: {
      bodyColor: '#e2e8f0',
      wingColor: '#94a3b8',
      accentColor: '#38bdf8',
      cockpitColor: '#0ea5e9',
      engineGlow: '#7dd3fc',
      shape: 'classic',
    },
  },
  {
    id: 'skin_viper',
    slot: 'planeSkin',
    name: 'Emerald Viper',
    rarity: 'uncommon',
    description: 'Swept-wing tactical glider trimmed in emerald green.',
    starter: true,
    planeSkin: {
      bodyColor: '#1e293b',
      wingColor: '#10b981',
      accentColor: '#34d399',
      cockpitColor: '#6ee7b7',
      engineGlow: '#34d399',
      shape: 'delta',
    },
  },
  {
    id: 'skin_cobalt',
    slot: 'planeSkin',
    name: 'Cobalt Interceptor',
    rarity: 'rare',
    description: 'Needle-nose supersonic dart painted in electric sky blue.',
    planeSkin: {
      bodyColor: '#0f172a',
      wingColor: '#0284c7',
      accentColor: '#38bdf8',
      cockpitColor: '#bae6fd',
      engineGlow: '#38bdf8',
      shape: 'interceptor',
    },
  },
  {
    id: 'skin_redbaron',
    slot: 'planeSkin',
    name: 'Crimson Ace',
    rarity: 'rare',
    description: 'Scarlet airframe with racing stripes and gold wingtips.',
    planeSkin: {
      bodyColor: '#dc2626',
      wingColor: '#991b1b',
      accentColor: '#facc15',
      cockpitColor: '#fef08a',
      engineGlow: '#fb923c',
      shape: 'classic',
    },
  },
  {
    id: 'skin_phantom',
    slot: 'planeSkin',
    name: 'Neon Phantom',
    rarity: 'epic',
    description: 'Stealth violet delta frame pulsing with ultraviolet energy.',
    planeSkin: {
      bodyColor: '#1e1b4b',
      wingColor: '#7e22ce',
      accentColor: '#e879f9',
      cockpitColor: '#f0abfc',
      engineGlow: '#c084fc',
      shape: 'phantom',
    },
  },
  {
    id: 'skin_goldwing',
    slot: 'planeSkin',
    name: 'Solaris Goldwing',
    rarity: 'legendary',
    description: 'Forged 24k solar fuselage that leaves a blazing golden wake.',
    planeSkin: {
      bodyColor: '#facc15',
      wingColor: '#d97706',
      accentColor: '#fef08a',
      cockpitColor: '#ffffff',
      engineGlow: '#fde047',
      shape: 'goldwing',
    },
  },
  {
    id: 'skin_void',
    slot: 'planeSkin',
    name: 'Apex Voidrunner',
    rarity: 'legendary',
    description: 'Obsidian experimental jet with prism-cyan plasma nacelles.',
    planeSkin: {
      bodyColor: '#090d16',
      wingColor: '#312e81',
      accentColor: '#22d3ee',
      cockpitColor: '#facc15',
      engineGlow: '#22d3ee',
      shape: 'void',
    },
  },

  // ===== PROFILE TITLES =====
  {
    id: 'title_rookie',
    slot: 'title',
    name: 'Rookie Pilot',
    rarity: 'common',
    description: 'Cleared for takeoff.',
    starter: true,
    titleText: 'ROOKIE PILOT',
  },
  {
    id: 'title_cloudchaser',
    slot: 'title',
    name: 'Cloud Chaser',
    rarity: 'uncommon',
    description: 'Always cruising above the weather.',
    starter: true,
    titleText: 'CLOUD CHASER',
  },
  {
    id: 'title_needle',
    slot: 'title',
    name: 'Needle Threader',
    rarity: 'rare',
    description: 'Threads tight bridges without a scratch.',
    titleText: 'NEEDLE THREADER',
  },
  {
    id: 'title_mach1',
    slot: 'title',
    name: 'Mach 1',
    rarity: 'rare',
    description: 'Breaks the sound barrier on lock-in.',
    titleText: 'MACH 1',
  },
  {
    id: 'title_deadcenter',
    slot: 'title',
    name: 'Dead Center',
    rarity: 'epic',
    description: 'Zero drift. Pure bullseye.',
    titleText: 'DEAD CENTER',
  },
  {
    id: 'title_ghostgap',
    slot: 'title',
    name: 'Ghost of the Gap',
    rarity: 'epic',
    description: 'Slipstream legend whispered on the leaderboards.',
    titleText: 'GHOST OF THE GAP',
  },
  {
    id: 'title_sovereign',
    slot: 'title',
    name: 'Goldwing Sovereign',
    rarity: 'legendary',
    description: 'Undisputed monarch of the Sweet Spot.',
    titleText: 'GOLDWING SOVEREIGN',
  },

  // ===== PROFILE PICTURES / AVATARS =====
  {
    id: 'avatar_wings',
    slot: 'avatar',
    name: 'Silver Wings',
    rarity: 'common',
    description: 'Classic pilot wing insignia.',
    starter: true,
    avatar: { icon: '✈️', bg: 'linear-gradient(135deg, #1e293b, #334155)', accent: '#94a3b8', glyph: 'wings' },
  },
  {
    id: 'avatar_radar',
    slot: 'avatar',
    name: 'Radar Lock',
    rarity: 'uncommon',
    description: 'Emerald target scope locked on the sweet spot.',
    starter: true,
    avatar: { icon: '📡', bg: 'linear-gradient(135deg, #064e3b, #0f172a)', accent: '#34d399', glyph: 'radar' },
  },
  {
    id: 'avatar_helmet',
    slot: 'avatar',
    name: 'Aero Helmet',
    rarity: 'rare',
    description: 'Tinted fighter visor reflecting the horizon.',
    avatar: { icon: '🪖', bg: 'linear-gradient(135deg, #0c4a6e, #1e293b)', accent: '#38bdf8', glyph: 'helmet' },
  },
  {
    id: 'avatar_compass',
    slot: 'avatar',
    name: 'True North',
    rarity: 'rare',
    description: 'Precision navigator compass rose.',
    avatar: { icon: '🧭', bg: 'linear-gradient(135deg, #1e3a8a, #0f172a)', accent: '#60a5fa', glyph: 'compass' },
  },
  {
    id: 'avatar_sonic',
    slot: 'avatar',
    name: 'Sonic Boom',
    rarity: 'epic',
    description: 'Shockwave cone breaking the sky.',
    avatar: { icon: '💥', bg: 'linear-gradient(135deg, #581c87, #1e1b4b)', accent: '#c084fc', glyph: 'sonic' },
  },
  {
    id: 'avatar_eagle',
    slot: 'avatar',
    name: 'Apex Eagle',
    rarity: 'epic',
    description: 'Predator of the upper stratosphere.',
    avatar: { icon: '🦅', bg: 'linear-gradient(135deg, #4c1d95, #0f172a)', accent: '#e879f9', glyph: 'eagle' },
  },
  {
    id: 'avatar_crown',
    slot: 'avatar',
    name: 'Crown Ace',
    rarity: 'legendary',
    description: 'Golden crown emblem reserved for legends.',
    avatar: { icon: '👑', bg: 'linear-gradient(135deg, #854d0e, #1c1917)', accent: '#facc15', glyph: 'crown' },
  },

  // ===== PROFILE BORDERS / FRAMES =====
  {
    id: 'border_steel',
    slot: 'border',
    name: 'Standard Rivet',
    rarity: 'common',
    description: 'Brushed steel aircraft frame.',
    starter: true,
    border: { cssBorder: '2px solid rgba(148, 163, 184, 0.55)', cssGlow: 'none' },
  },
  {
    id: 'border_emerald',
    slot: 'border',
    name: 'Emerald Trim',
    rarity: 'uncommon',
    description: 'Clean green radar edge glow.',
    starter: true,
    border: { cssBorder: '2px solid #22c55e', cssGlow: '0 0 12px rgba(34, 197, 94, 0.45)' },
  },
  {
    id: 'border_horizon',
    slot: 'border',
    name: 'Electric Horizon',
    rarity: 'rare',
    description: 'Charged cyan halo around your pilot badge.',
    border: { cssBorder: '2px solid #38bdf8', cssGlow: '0 0 16px rgba(56, 189, 248, 0.55)' },
  },
  {
    id: 'border_plasma',
    slot: 'border',
    name: 'Plasma Pulse',
    rarity: 'epic',
    description: 'Pulsing violet plasma ring.',
    border: { cssBorder: '2px solid #a855f7', cssGlow: '0 0 18px rgba(168, 85, 247, 0.65)', animated: true },
  },
  {
    id: 'border_solar',
    slot: 'border',
    name: 'Solar Flare',
    rarity: 'legendary',
    description: 'Radiant golden corona that gleams on the leaderboard.',
    border: { cssBorder: '2px solid #facc15', cssGlow: '0 0 22px rgba(250, 204, 21, 0.75)', animated: true },
  },

  // ===== CONTRAILS =====
  {
    id: 'contrail_cloud',
    slot: 'contrail',
    name: 'Cloud White',
    rarity: 'common',
    description: 'Classic crisp condensation stream.',
    starter: true,
    contrail: { primary: 'rgba(226, 232, 240, 0.75)', secondary: 'rgba(148, 163, 184, 0.25)', style: 'vapor' },
  },
  {
    id: 'contrail_emerald',
    slot: 'contrail',
    name: 'Emerald Ion',
    rarity: 'uncommon',
    description: 'Luminous green slipstream.',
    starter: true,
    contrail: { primary: 'rgba(52, 211, 153, 0.85)', secondary: 'rgba(16, 185, 129, 0.28)', style: 'ion' },
  },
  {
    id: 'contrail_cobalt',
    slot: 'contrail',
    name: 'Cobalt Jetstream',
    rarity: 'rare',
    description: 'Twin electric-blue jet ribbons.',
    contrail: { primary: 'rgba(56, 189, 248, 0.9)', secondary: 'rgba(14, 165, 233, 0.3)', style: 'ribbon' },
  },
  {
    id: 'contrail_uv',
    slot: 'contrail',
    name: 'Ultraviolet Plasma',
    rarity: 'epic',
    description: 'Crackling violet-pink energy wake.',
    contrail: { primary: 'rgba(192, 132, 252, 0.92)', secondary: 'rgba(232, 121, 249, 0.35)', style: 'plasma' },
  },
  {
    id: 'contrail_stardust',
    slot: 'contrail',
    name: 'Golden Stardust',
    rarity: 'legendary',
    description: 'Glittering solar particles trailing behind your wings.',
    contrail: { primary: 'rgba(250, 204, 21, 0.95)', secondary: 'rgba(251, 146, 60, 0.4)', style: 'sparkle' },
  },

  // ===== TAKEOFF / BURST EFFECTS =====
  {
    id: 'effect_vapor',
    slot: 'effect',
    name: 'Classic Vapor Cone',
    rarity: 'common',
    description: 'Clean white airburst on sweet spots.',
    starter: true,
    effect: { ringColor: '#e2e8f0', particleColors: ['#f8fafc', '#94a3b8'], style: 'vapor' },
  },
  {
    id: 'effect_emerald_sparks',
    slot: 'effect',
    name: 'Emerald Sparks',
    rarity: 'uncommon',
    description: 'Crisp emerald spark ring when you thread the gap.',
    starter: true,
    effect: { ringColor: '#34d399', particleColors: ['#34d399', '#6ee7b7', '#ffffff'], style: 'sparks' },
  },
  {
    id: 'effect_sonic',
    slot: 'effect',
    name: 'Sonic Shockwave',
    rarity: 'rare',
    description: 'Double cyan mach-rings that ripple across the sky.',
    effect: { ringColor: '#38bdf8', particleColors: ['#38bdf8', '#bae6fd', '#ffffff'], style: 'sonic' },
  },
  {
    id: 'effect_lightning',
    slot: 'effect',
    name: 'Arc Lightning',
    rarity: 'epic',
    description: 'Violet-electric burst on clean passes and barrier breaks.',
    effect: { ringColor: '#c084fc', particleColors: ['#a855f7', '#e879f9', '#38bdf8'], style: 'lightning' },
  },
  {
    id: 'effect_supernova',
    slot: 'effect',
    name: 'Solar Supernova',
    rarity: 'legendary',
    description: 'Blinding gold starburst explosion worthy of an Ace.',
    effect: { ringColor: '#facc15', particleColors: ['#facc15', '#fb923c', '#fef08a', '#ffffff'], style: 'supernova' },
  },
];

export const COSMETIC_BY_ID: Record<string, CosmeticItem> = Object.fromEntries(
  COSMETIC_CATALOG.map((item) => [item.id, item])
);

export const DEFAULT_EQUIPPED: Record<CosmeticSlot, string> = {
  planeSkin: 'skin_cadet',
  title: 'title_rookie',
  avatar: 'avatar_wings',
  border: 'border_steel',
  contrail: 'contrail_cloud',
  effect: 'effect_vapor',
};

export function getCosmetic(id: string | undefined, fallbackSlot: CosmeticSlot): CosmeticItem {
  if (id && COSMETIC_BY_ID[id]) return COSMETIC_BY_ID[id];
  return COSMETIC_BY_ID[DEFAULT_EQUIPPED[fallbackSlot]];
}

export function getCosmeticsBySlot(slot: CosmeticSlot): CosmeticItem[] {
  return COSMETIC_CATALOG.filter((c) => c.slot === slot).sort(
    (a, b) => RARITY_META[a.rarity].rank - RARITY_META[b.rarity].rank
  );
}

export function getStarterCosmeticIds(): string[] {
  return COSMETIC_CATALOG.filter((c) => c.starter).map((c) => c.id);
}

// ===== RUN RARITY PROGRESSION =====

export interface RunRarityState {
  rarity: Rarity;
  buffCharge: number; // 0 or 1; hitting 2 upgrades rarity!
  streak: number;
  damageLevel: number; // 0 (pristine) .. 3 (smoking/damaged)
}

export type RarityDeltaEvent =
  | 'instant-upgrade'
  | 'charge-upgrade'
  | 'buff-charge'
  | 'steady'
  | 'nerf-charge'
  | 'downgrade';

export interface RunRarityStepResult {
  next: RunRarityState;
  event: RarityDeltaEvent;
  label: string;
}

export const INITIAL_RUN_RARITY: RunRarityState = {
  rarity: 'common',
  buffCharge: 0,
  streak: 0,
  damageLevel: 0,
};

export function stepRunRarity(
  current: RunRarityState,
  tier: ScoreTier,
  score: number
): RunRarityStepResult {
  const rank = RARITY_META[current.rarity].rank;

  // Dead center (98-100): IMMEDIATE rarity upgrade!
  if (tier === 'dead-center') {
    const nextRank = Math.min(RARITY_ORDER.length - 1, rank + 1);
    const upgraded = nextRank > rank;
    return {
      next: {
        rarity: RARITY_ORDER[nextRank],
        buffCharge: 0,
        streak: current.streak + 1,
        damageLevel: Math.max(0, current.damageLevel - 1),
      },
      event: 'instant-upgrade',
      label: upgraded
        ? `RARITY UP → ${RARITY_META[RARITY_ORDER[nextRank]].label.toUpperCase()}!`
        : 'LEGENDARY OVERDRIVE!',
    };
  }

  // In the zone (83-97) or strong close (>= 68): +1 subtle buff; 2 buffs upgrade rarity!
  if (tier === 'in-zone' || (tier === 'close' && score >= 68)) {
    const nextCharge = current.buffCharge + 1;
    if (nextCharge >= 2) {
      const nextRank = Math.min(RARITY_ORDER.length - 1, rank + 1);
      const upgraded = nextRank > rank;
      return {
        next: {
          rarity: RARITY_ORDER[nextRank],
          buffCharge: 0,
          streak: current.streak + 1,
          damageLevel: Math.max(0, current.damageLevel - 1),
        },
        event: 'charge-upgrade',
        label: upgraded
          ? `2× BUFF → ${RARITY_META[RARITY_ORDER[nextRank]].label.toUpperCase()}!`
          : 'MAX RARITY CHARGED!',
      };
    }
    return {
      next: {
        rarity: current.rarity,
        buffCharge: nextCharge,
        streak: current.streak + 1,
        damageLevel: Math.max(0, current.damageLevel - 1),
      },
      event: 'buff-charge',
      label: 'SUBTLE BUFF (+1/2 TO UPGRADE)',
    };
  }

  // Mild clip (close < 68 or warm): turbulence, loses buff charge
  if (tier === 'close' || tier === 'warm') {
    const hadCharge = current.buffCharge > 0;
    return {
      next: {
        rarity: current.rarity,
        buffCharge: 0,
        streak: 0,
        damageLevel: Math.min(2, current.damageLevel + 1),
      },
      event: hadCharge ? 'nerf-charge' : 'steady',
      label: hadCharge ? 'CLIPPED — BUFF LOST' : 'CLIPPED — STAY STEADY',
    };
  }

  // Way off or timeout: heavy hit, drops 1 rarity tier!
  const nextRank = Math.max(0, rank - 1);
  const dropped = nextRank < rank;
  return {
    next: {
      rarity: RARITY_ORDER[nextRank],
      buffCharge: 0,
      streak: 0,
      damageLevel: Math.min(3, current.damageLevel + 1),
    },
    event: dropped ? 'downgrade' : 'nerf-charge',
    label: dropped
      ? `HIT! RARITY DOWN → ${RARITY_META[RARITY_ORDER[nextRank]].label.toUpperCase()}`
      : 'HEAVY IMPACT — STALLED!',
  };
}
