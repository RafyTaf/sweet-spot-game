import type { CategoryDataset, CategoryEntry } from '../data';

export interface TargetZone {
  min: number;
  max: number;
  bullseye: number;
}

export type ScoreTier =
  | 'dead-center'
  | 'in-zone'
  | 'close'
  | 'warm'
  | 'way-off'
  | 'timeout';

export type Direction = 'bullseye' | 'in-zone' | 'too-obvious' | 'too-obscure' | 'timeout';

export interface RoundEvaluation {
  score: number;
  tier: ScoreTier;
  tierLabel: string;
  emoji: string;
  direction: Direction;
  directionLabel: string;
  distanceFromBullseye: number;
  distanceFromZone: number;
}

export function evaluateAnswer(popularity: number | null, zone: TargetZone): RoundEvaluation {
  if (popularity === null) {
    return {
      score: 0,
      tier: 'timeout',
      tierLabel: 'Time Up',
      emoji: '⬜',
      direction: 'timeout',
      directionLabel: 'No answer locked in',
      distanceFromBullseye: 100,
      distanceFromZone: 100,
    };
  }

  const diff = Math.abs(popularity - zone.bullseye);
  const halfWidth = (zone.max - zone.min) / 2;
  const inZone = popularity >= zone.min && popularity <= zone.max;
  const distFromZone = inZone
    ? 0
    : popularity > zone.max
      ? popularity - zone.max
      : zone.min - popularity;

  const r1 = (n: number) => Math.round(n * 10) / 10;

  let direction: Direction;
  let directionLabel: string;
  if (diff <= 1.2) {
    direction = 'bullseye';
    directionLabel = 'Bullseye — dead center!';
  } else if (inZone) {
    direction = 'in-zone';
    directionLabel = popularity > zone.bullseye ? 'Inside zone (slightly warm)' : 'Inside zone (slightly rare)';
  } else if (popularity > zone.max) {
    direction = 'too-obvious';
    directionLabel = `Too obvious (+${r1(distFromZone)}% above zone)`;
  } else {
    direction = 'too-obscure';
    directionLabel = `Too obscure (-${r1(distFromZone)}% below zone)`;
  }

  // Dead Center: diff <= 1.2 -> 98-100 pts (diff <= 0.6 -> 100)
  if (diff <= 1.2) {
    const score = diff <= 0.6 ? 100 : Math.round(100 - ((diff - 0.6) / 0.6) * 2);
    return {
      score,
      tier: 'dead-center',
      tierLabel: 'DEAD CENTER',
      emoji: '🎯',
      direction,
      directionLabel,
      distanceFromBullseye: r1(diff),
      distanceFromZone: 0,
    };
  }

  // In the Zone: inside [min, max] -> 83-97 pts
  if (inZone) {
    const frac = (diff - 1.2) / Math.max(0.1, halfWidth - 1.2);
    const score = Math.round(97 - frac * 14);
    return {
      score: Math.max(83, Math.min(97, score)),
      tier: 'in-zone',
      tierLabel: 'IN THE ZONE',
      emoji: '🟢',
      direction,
      directionLabel,
      distanceFromBullseye: r1(diff),
      distanceFromZone: 0,
    };
  }

  // Close: within 8% outside zone -> 58-82 pts
  if (distFromZone <= 8) {
    const frac = distFromZone / 8;
    const score = Math.round(82 - frac * 24);
    return {
      score: Math.max(58, Math.min(82, score)),
      tier: 'close',
      tierLabel: 'CLOSE',
      emoji: '🟡',
      direction,
      directionLabel,
      distanceFromBullseye: r1(diff),
      distanceFromZone: r1(distFromZone),
    };
  }

  // Getting Warm: within 20% outside zone -> 28-57 pts
  if (distFromZone <= 20) {
    const frac = (distFromZone - 8) / 12;
    const score = Math.round(57 - frac * 29);
    return {
      score: Math.max(28, Math.min(57, score)),
      tier: 'warm',
      tierLabel: 'GETTING WARM',
      emoji: '🟠',
      direction,
      directionLabel,
      distanceFromBullseye: r1(diff),
      distanceFromZone: r1(distFromZone),
    };
  }

  // Way Off: >20% outside zone -> 2-27 pts
  const frac = Math.min(1, (distFromZone - 20) / 55);
  const score = Math.max(2, Math.round(27 - frac * 25));
  return {
    score,
    tier: 'way-off',
    tierLabel: 'WAY OFF',
    emoji: '🔴',
    direction,
    directionLabel,
    distanceFromBullseye: r1(diff),
    distanceFromZone: r1(distFromZone),
  };
}

export interface SpectrumExamples {
  obvious: CategoryEntry[];
  sweetSpot: CategoryEntry[];
  obscure: CategoryEntry[];
}

export function getSpectrumExamples(
  dataset: CategoryDataset,
  zone: TargetZone,
  excludeName?: string
): SpectrumExamples {
  const pool = dataset.entries.filter((e) => e.name !== excludeName);

  const obvious = [...pool]
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, 3);

  const sweetSpot = [...pool]
    .sort((a, b) => Math.abs(a.popularity - zone.bullseye) - Math.abs(b.popularity - zone.bullseye))
    .slice(0, 3);

  const obscure = [...pool]
    .filter((e) => e.popularity >= 0.2)
    .sort((a, b) => a.popularity - b.popularity)
    .slice(0, 3);

  return { obvious, sweetSpot, obscure };
}
