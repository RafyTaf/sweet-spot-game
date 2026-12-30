/// <reference types="vite/client" />
import type { Rarity } from './cosmetics';

const BASE = import.meta.env.BASE_URL || '/';

export function planeSpriteUrl(skinId: string): string {
  return `${BASE}sprites/plane_${skinId}.webp`;
}

export function crateSpriteUrl(rarity: Rarity): string {
  return `${BASE}sprites/crate_${rarity}.webp`;
}

export function pylonSpriteUrl(kind: 'top' | 'bot'): string {
  return `${BASE}sprites/pylon_${kind}.webp`;
}

const imageCache = new Map<string, HTMLImageElement>();

export function getCachedSprite(url: string): HTMLImageElement | null {
  if (typeof window === 'undefined') return null;
  let img = imageCache.get(url);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = url;
    imageCache.set(url, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function preloadCoreSprites(skinIds: string[]): void {
  if (typeof window === 'undefined') return;
  const urls = [
    ...skinIds.map(planeSpriteUrl),
    ...(['common', 'uncommon', 'rare', 'epic', 'legendary'] as Rarity[]).map(crateSpriteUrl),
    pylonSpriteUrl('top'),
    pylonSpriteUrl('bot'),
  ];
  for (const url of urls) {
    getCachedSprite(url);
  }
}
