import { useEffect, useRef } from 'react';
import {
  RARITY_META,
  getCosmetic,
  type RunRarityState,
} from '../engine/cosmetics';
import type { RoundEvaluation, TargetZone } from '../engine/scoring';
import { sound } from '../engine/sound';
import {
  crateSpriteUrl,
  getCachedSprite,
  planeSpriteUrl,
} from '../engine/sprites';

export type FlightPhase = 'cruising' | 'revealing' | 'settled' | 'finale' | 'crate-ready';

interface PlaneFlightCanvasProps {
  phase: FlightPhase;
  zone: TargetZone;
  targetPopularity: number | null;
  evaluation: RoundEvaluation | null;
  rarityState: RunRarityState;
  skinId: string;
  contrailId: string;
  effectId: string;
  roundKey: string;
  ambientOnly?: boolean;
  onRevealComplete?: () => void;
  onFinaleComplete?: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
  kind: 'contrail' | 'spark' | 'dust' | 'water' | 'star' | 'smoke';
}

interface Ripple {
  x: number;
  y: number;
  rx: number;
  maxRx: number;
  alpha: number;
  color: string;
  lineWidth: number;
}

interface Cloud {
  x: number;
  y: number;
  w: number;
  h: number;
  speed: number;
  alpha: number;
}

// Cohesive Warm Golden-Hour Dusk + Ocean Palettes per visual rarity
// [skyTop, skyMid, skyHorizon, waterTop, waterBot, sunGlow]
const DUSK_PALETTES: [string, string, string, string, string, string][] = [
  ['#161526', '#332842', '#9e6258', '#1a2438', '#0c1322', 'rgba(248, 178, 120, 0.42)'], // Common: warm twilight apricot
  ['#111f26', '#214547', '#bf8854', '#132b34', '#091820', 'rgba(134, 239, 172, 0.34)'], // Uncommon: sage-gold aurora
  ['#101b33', '#234670', '#d68956', '#132847', '#091529', 'rgba(125, 211, 252, 0.38)'], // Rare: cerulean sunset
  ['#1d112b', '#4d2559', '#d46672', '#261738', '#110a1c', 'rgba(216, 180, 254, 0.40)'], // Epic: velvet rose-violet dusk
  ['#21120c', '#6b3614', '#e8a33a', '#301d12', '#140c08', 'rgba(253, 224, 71, 0.50)'],  // Legendary: molten solar gold
];

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - clamp(t, 0, 1), 3);
}

function easeInOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export function PlaneFlightCanvas({
  phase,
  zone,
  targetPopularity,
  evaluation,
  rarityState,
  skinId,
  contrailId,
  effectId,
  roundKey,
  ambientOnly = false,
  onRevealComplete,
  onFinaleComplete,
}: PlaneFlightCanvasProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const skin = getCosmetic(skinId, 'planeSkin').planeSkin!;
  const contrail = getCosmetic(contrailId, 'contrail').contrail!;
  const effect = getCosmetic(effectId, 'effect').effect!;
  const rarityMeta = RARITY_META[rarityState.rarity];

  const simRef = useRef({
    t: 0,
    w: 440,
    h: 520,
    planeX: 130,
    planeY: 180,
    planePitch: 0,
    planeAlpha: 1,
    speedMult: 1,
    camZoom: 1,
    shakeMag: 0,
    goldFlash: 0,
    upgradeFlash: 0,
    upgradeColor: '#f59e42',
    hitstopMs: 0,
    lastRarityRank: 0,
    // Platform state
    platformEnter: 0, // 0 = offscreen right, 1 = centered on water
    platformGlowRing: null as null | 'bullseye' | 'sweet' | 'edge',
    // Reveal choreography
    revealActive: false,
    revealElapsed: 0,
    startX: 130,
    startY: 180,
    touchdownFired: false,
    teeterFired: false,
    verdictFired: false,
    splashed: false,
    calloutText: '',
    calloutColor: '#fde68a',
    calloutAlpha: 0,
    // Finale choreography
    finaleActive: false,
    finaleElapsed: 0,
    barrierShattered: false,
    crateY: -90,
    // World
    particles: [] as Particle[],
    ripples: [] as Ripple[],
    clouds: [] as Cloud[],
    stars: [] as { x: number; y: number; r: number; tw: number }[],
    horizonOffset: 0,
  });

  const callbacksRef = useRef({ onRevealComplete, onFinaleComplete });
  callbacksRef.current = { onRevealComplete, onFinaleComplete };

  const propsRef = useRef({
    phase,
    zone,
    targetPopularity,
    evaluation,
    rarityState,
    skinId,
    skin,
    contrail,
    effect,
    rarityMeta,
    ambientOnly,
  });
  propsRef.current = {
    phase,
    zone,
    targetPopularity,
    evaluation,
    rarityState,
    skinId,
    skin,
    contrail,
    effect,
    rarityMeta,
    ambientOnly,
  };

  // Visual rarity upgrade pulse
  useEffect(() => {
    const sim = simRef.current;
    const rank = RARITY_META[rarityState.rarity].rank;
    if (rank > sim.lastRarityRank) {
      sim.upgradeFlash = 0.75;
      sim.upgradeColor = RARITY_META[rarityState.rarity].color;
    }
    sim.lastRarityRank = rank;
  }, [rarityState.rarity]);

  // Reset per round
  useEffect(() => {
    const sim = simRef.current;
    sim.revealActive = false;
    sim.revealElapsed = 0;
    sim.touchdownFired = false;
    sim.teeterFired = false;
    sim.verdictFired = false;
    sim.splashed = false;
    sim.planeAlpha = 1;
    sim.platformEnter = 0;
    sim.platformGlowRing = null;
    sim.finaleActive = false;
    sim.finaleElapsed = 0;
    sim.barrierShattered = false;
    sim.speedMult = 1;
    sim.camZoom = 1;
    sim.calloutAlpha = 0;
  }, [roundKey, ambientOnly]);

  // Trigger reveal or finale
  useEffect(() => {
    const sim = simRef.current;
    if (phase === 'revealing') {
      sim.revealActive = true;
      sim.revealElapsed = 0;
      sim.startX = sim.planeX;
      sim.startY = sim.planeY;
      sim.touchdownFired = false;
      sim.teeterFired = false;
      sim.verdictFired = false;
      sim.splashed = false;
      sim.planeAlpha = 1;
      sim.platformGlowRing = null;
      sim.calloutAlpha = 0;
    } else if (phase === 'finale') {
      sim.finaleActive = true;
      sim.finaleElapsed = 0;
      sim.barrierShattered = false;
      sim.planeAlpha = 1;
      sim.crateY = -80;
      sim.speedMult = 1.6;
      sim.calloutAlpha = 0;
    }
  }, [phase]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sim = simRef.current;

    const syncSize = () => {
      const rect = wrap.getBoundingClientRect();
      const w = Math.max(280, Math.round(rect.width));
      const h = Math.max(180, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sim.w = w;
      sim.h = h;
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(wrap);

    if (sim.clouds.length === 0) {
      for (let i = 0; i < 10; i++) {
        sim.clouds.push({
          x: Math.random() * 600,
          y: 35 + Math.random() * 190,
          w: 70 + Math.random() * 100,
          h: 18 + Math.random() * 16,
          speed: 0.22 + Math.random() * 0.32,
          alpha: 0.08 + Math.random() * 0.09,
        });
      }
      for (let i = 0; i < 32; i++) {
        sim.stars.push({
          x: Math.random(),
          y: Math.random() * 0.42,
          r: 0.6 + Math.random() * 1.2,
          tw: Math.random() * Math.PI * 2,
        });
      }
    }

    let rafId = 0;
    let lastTs = performance.now();

    const spawnSplash = (x: number, y: number, big: boolean) => {
      const count = big ? 48 : 32;
      for (let i = 0; i < count; i++) {
        const ang = -Math.PI * (0.15 + Math.random() * 0.7);
        const spd = (big ? 2.4 : 1.8) + Math.random() * (big ? 5.6 : 4.0);
        sim.particles.push({
          x: x + (Math.random() - 0.5) * 24,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: (big ? 3.0 : 2.4) + Math.random() * 4.2,
          alpha: 0.92,
          decay: 0.015 + Math.random() * 0.014,
          color: Math.random() > 0.35 ? '#f8fafc' : '#bae6fd',
          kind: 'water',
        });
      }
      sim.ripples.push(
        { x, y, rx: 14, maxRx: big ? 135 : 95, alpha: 0.85, color: '#f8fafc', lineWidth: 2.6 },
        { x, y, rx: 6, maxRx: big ? 90 : 65, alpha: 0.75, color: '#bae6fd', lineWidth: 1.8 }
      );
    };

    const spawnBurst = (
      x: number,
      y: number,
      count: number,
      colors: string[],
      kind: Particle['kind'],
      speedRange: [number, number],
      sizeRange: [number, number]
    ) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speedRange[0] + Math.random() * (speedRange[1] - speedRange[0]);
        sim.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: sizeRange[0] + Math.random() * (sizeRange[1] - sizeRange[0]),
          alpha: 1,
          decay: 0.013 + Math.random() * 0.018,
          color: colors[Math.floor(Math.random() * colors.length)],
          kind,
        });
      }
    };

    const drawPlatform = (
      cx: number,
      cy: number,
      rx: number,
      ry: number,
      glowRing: typeof sim.platformGlowRing,
      t: number
    ) => {
      // Water-line foam ring lapping gently around the circular deck
      const foamPulse = 1 + Math.sin(t * 2.4) * 0.025;
      ctx.save();
      ctx.strokeStyle = 'rgba(248, 240, 226, 0.24)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 12, rx * 1.06 * foamPulse, ry * 1.12 * foamPulse, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Cylindrical metallic side wall of the floating platform
      const wallGrad = ctx.createLinearGradient(cx - rx, cy, cx + rx, cy);
      wallGrad.addColorStop(0, '#1e1b2e');
      wallGrad.addColorStop(0.5, '#3b354d');
      wallGrad.addColorStop(1, '#151321');
      ctx.fillStyle = wallGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 13, rx, ry, 0, 0, Math.PI);
      ctx.lineTo(cx - rx, cy);
      ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, 0, true);
      ctx.closePath();
      ctx.fill();

      // Top circular deck surface
      const deckGrad = ctx.createRadialGradient(cx, cy - ry * 0.2, rx * 0.08, cx, cy, rx);
      deckGrad.addColorStop(0, '#3a344a');
      deckGrad.addColorStop(0.7, '#272336');
      deckGrad.addColorStop(1, '#1c1828');
      ctx.fillStyle = deckGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Outer rim bevel
      ctx.strokeStyle = glowRing === 'edge' ? 'rgba(245, 158, 66, 0.85)' : 'rgba(253, 240, 220, 0.28)';
      ctx.lineWidth = glowRing === 'edge' ? 2.5 : 1.6;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Subtle outer target ring (72% radius)
      ctx.strokeStyle = 'rgba(253, 240, 220, 0.14)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Sweet Spot inner ring (42% radius) — warm amber-gold!
      const sweetGlow = glowRing === 'sweet' || glowRing === 'bullseye';
      ctx.fillStyle = sweetGlow ? 'rgba(245, 158, 66, 0.26)' : 'rgba(245, 158, 66, 0.10)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * 0.42, ry * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = sweetGlow ? 'rgba(251, 191, 36, 0.92)' : 'rgba(245, 158, 66, 0.45)';
      ctx.lineWidth = sweetGlow ? 2.4 : 1.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * 0.42, ry * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Dead Center golden bullseye disc (14% radius)
      const bullGlow = glowRing === 'bullseye';
      ctx.fillStyle = bullGlow ? 'rgba(253, 224, 71, 0.92)' : 'rgba(251, 191, 36, 0.45)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * 0.14, ry * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const drawPlane3D = (
      cx: number,
      cy: number,
      pitch: number,
      alpha: number,
      skinIdVal: string,
      s: typeof skin,
      auraColor: string,
      rarityRank: number,
      buffCharge: number,
      t: number,
      showAfterburner: boolean
    ) => {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(cx, cy);
      ctx.rotate(pitch);

      // Visual-only Rarity Aura
      if (rarityRank >= 1 || buffCharge > 0) {
        const pulse = 1 + Math.sin(t * 4.5) * 0.08;
        const col = rarityRank >= 1 ? auraColor : '#f59e42';
        const auraR = (38 + rarityRank * 10) * pulse;
        const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, auraR);
        grad.addColorStop(0, col + (rarityRank >= 3 ? '64' : rarityRank >= 1 ? '44' : '26'));
        grad.addColorStop(0.55, col + '18');
        grad.addColorStop(1, col + '00');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, auraR, 0, Math.PI * 2);
        ctx.fill();

        if (rarityRank >= 2) {
          ctx.strokeStyle = col;
          ctx.globalAlpha = alpha * (0.38 + Math.sin(t * 5.5) * 0.14);
          ctx.lineWidth = rarityRank >= 4 ? 2.2 : 1.5;
          ctx.beginPath();
          ctx.ellipse(2, 0, 44 + rarityRank * 4, 18 + rarityRank * 1.4, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = alpha;
        }

        if (rarityRank >= 4) {
          for (let i = 0; i < 4; i++) {
            const a = t * 3 + (i * Math.PI) / 2;
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(Math.cos(a) * 48, Math.sin(a) * 20, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Engine afterburner flame (dims when rolling/stopped on deck)
      if (showAfterburner) {
        const flameLen = (16 + Math.sin(t * 36) * 4) * Math.max(0.35, sim.speedMult);
        const flameGrad = ctx.createLinearGradient(-32 - flameLen, 0, -28, 0);
        flameGrad.addColorStop(0, 'rgba(255,255,255,0)');
        flameGrad.addColorStop(0.45, rarityRank >= 2 ? auraColor : s.engineGlow);
        flameGrad.addColorStop(1, '#ffffff');
        ctx.fillStyle = flameGrad;
        ctx.beginPath();
        ctx.moveTo(-28, -4.8);
        ctx.lineTo(-32 - flameLen, 0);
        ctx.lineTo(-28, 4.8);
        ctx.closePath();
        ctx.fill();
      }

      const img = getCachedSprite(planeSpriteUrl(skinIdVal));
      const drawW = 104;
      const drawH = 52;
      if (img) {
        ctx.save();
        if (rarityRank >= 1) {
          ctx.shadowColor = auraColor;
          ctx.shadowBlur = 10 + rarityRank * 4;
        } else {
          ctx.shadowColor = 'rgba(0,0,0,0.4)';
          ctx.shadowBlur = 10;
          ctx.shadowOffsetY = 5;
        }
        ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();
      }

      // Subtle visual buff-charge pips below tail
      if (!propsRef.current.ambientOnly && buffCharge > 0) {
        for (let i = 0; i < 2; i++) {
          ctx.fillStyle = i < buffCharge ? '#fbbf24' : 'rgba(255,255,255,0.22)';
          ctx.beginPath();
          ctx.arc(-20 + i * 9, 24, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    };

    const drawParachuteCrate3D = (cx: number, cy: number, rMeta: typeof rarityMeta) => {
      ctx.save();
      ctx.translate(cx, cy);

      const chuteGrad = ctx.createLinearGradient(0, -72, 0, -42);
      chuteGrad.addColorStop(0, '#fdf6ec');
      chuteGrad.addColorStop(1, rMeta.color);
      ctx.fillStyle = chuteGrad;
      ctx.beginPath();
      ctx.arc(0, -44, 40, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(253, 246, 236, 0.65)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-34, -44);
      ctx.lineTo(-14, -14);
      ctx.moveTo(0, -44);
      ctx.lineTo(0, -14);
      ctx.moveTo(34, -44);
      ctx.lineTo(14, -14);
      ctx.stroke();

      const glow = ctx.createRadialGradient(0, 6, 4, 0, 6, 58);
      glow.addColorStop(0, rMeta.color + 'aa');
      glow.addColorStop(1, rMeta.color + '00');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 6, 58, 0, Math.PI * 2);
      ctx.fill();

      const img = getCachedSprite(crateSpriteUrl(rMeta.id));
      if (img) {
        ctx.drawImage(img, -36, -28, 72, 72);
      }
      ctx.restore();
    };

    const tick = (now: number) => {
      const dtMs = Math.min(48, now - lastTs);
      lastTs = now;

      if (sim.hitstopMs > 0) {
        sim.hitstopMs = Math.max(0, sim.hitstopMs - dtMs);
        rafId = requestAnimationFrame(tick);
        return;
      }

      const dt = dtMs / 1000;
      sim.t += dt;

      const cur = propsRef.current;
      const W = sim.w;
      const H = sim.h;
      const horizonY = H * (cur.ambientOnly ? 0.68 : 0.65);
      const platCx = W * 0.5;
      const platCy = H * 0.77;
      const platRx = Math.min(W * 0.37, 168);
      const platRy = platRx * 0.27;
      const rRank = cur.rarityMeta.rank;

      // Scroll world gently
      const worldSpeed =
        cur.phase === 'settled' || cur.phase === 'crate-ready'
          ? 0.22
          : cur.phase === 'revealing' && sim.touchdownFired
            ? Math.max(0.2, sim.speedMult * 0.65)
            : sim.speedMult;

      sim.horizonOffset = (sim.horizonOffset + dt * 26 * worldSpeed) % W;
      for (const cl of sim.clouds) {
        cl.x -= cl.speed * worldSpeed * (dt * 60);
        if (cl.x + cl.w < -20) {
          cl.x = W + 30;
          cl.y = 32 + Math.random() * (horizonY - 85);
        }
      }

      // ===== PHASE KINEMATICS =====
      let showAfterburner = true;

      if (cur.phase === 'cruising') {
        const cruiseX = cur.ambientOnly ? W * 0.46 : W * 0.30;
        const cruiseY = cur.ambientOnly ? H * 0.44 : H * 0.39;
        const bobY = Math.sin(sim.t * 1.9) * 10;
        const targetY = cruiseY + bobY;
        const dy = targetY - sim.planeY;
        sim.planeX += (cruiseX - sim.planeX) * Math.min(1, dt * 4);
        sim.planeY += dy * Math.min(1, dt * 5);
        sim.planePitch = clamp(Math.cos(sim.t * 1.9) * 0.065 + dy * 0.008, -0.22, 0.22);
        sim.speedMult += (1 - sim.speedMult) * Math.min(1, dt * 3);
        sim.camZoom += (1 - sim.camZoom) * Math.min(1, dt * 3);
        sim.platformEnter += (0 - sim.platformEnter) * Math.min(1, dt * 4);
      } else if (cur.phase === 'revealing' && sim.revealActive) {
        sim.revealElapsed += dt;
        const e = sim.revealElapsed;
        const tier = cur.evaluation?.tier ?? 'way-off';
        const dir = cur.evaluation?.direction ?? 'too-obvious';
        const isUndershootSplash = (tier === 'way-off' && dir === 'too-obscure') || tier === 'timeout';

        // Slide circular ocean platform smoothly into center frame
        sim.platformEnter = easeOutCubic(e / 0.85);

        const deckY = platCy - 14;
        const leftEntryX = platCx - platRx * 0.86;

        if (isUndershootSplash) {
          // Drops short of the circular platform straight into the ocean!
          const dropDur = 1.05;
          const p = clamp(e / dropDur, 0, 1);
          const splashX = platCx - platRx * 1.18;
          const splashY = platCy + 8;
          if (p < 1) {
            sim.planeX = sim.startX + (splashX - sim.startX) * easeInOutCubic(p);
            sim.planeY = sim.startY + (splashY - sim.startY) * (p * p);
            sim.planePitch = 0.32 + p * 0.35;
            sim.speedMult = 0.65 - p * 0.3;
          } else {
            showAfterburner = false;
            sim.speedMult = 0.2;
            if (!sim.splashed) {
              sim.splashed = true;
              sim.planeAlpha = 0;
              sim.shakeMag = 14;
              sound.playWaterSplash(true);
              spawnSplash(splashX, splashY, true);
              sim.calloutText = tier === 'timeout' ? 'STALLED' : 'SPLASH';
              sim.calloutColor = '#fda4af';
              sim.calloutAlpha = 1;
            }
          }
          if (e >= 2.35) {
            sim.revealActive = false;
            callbacksRef.current.onRevealComplete?.();
          }
        } else {
          // Standard Approach (0..0.85s) -> Touchdown (0.85s) -> Suspenseful Roll (0.85..2.25s) -> Verdict & Linger (2.25..3.3s)
          const descentDur = 0.85;
          const rollDur = 1.4;

          if (e < descentDur) {
            const p = easeInOutCubic(e / descentDur);
            sim.planeX = sim.startX + (leftEntryX - sim.startX) * p;
            sim.planeY = sim.startY + (deckY - sim.startY) * p;
            sim.planePitch = Math.sin(p * Math.PI) * 0.22;
            sim.speedMult = 1.15 - p * 0.35;
            sim.camZoom = 1 + p * 0.04;
          } else {
            showAfterburner = false;
            if (!sim.touchdownFired) {
              sim.touchdownFired = true;
              sim.shakeMag = 3.5;
              sound.playTouchdown();
              sound.playRollDecel(rollDur);
              spawnBurst(leftEntryX - 8, deckY + 14, 14, ['#fdf6ec', '#d6c7b8'], 'dust', [0.8, 2.8], [2.5, 5]);
            }

            const rollT = clamp((e - descentDur) / rollDur, 0, 1);
            const decel = easeOutCubic(rollT);
            sim.speedMult = Math.max(0.2, (1 - rollT) * 0.9);
            sim.camZoom = 1.04 + decel * 0.04;

            // Compute stopping X on the circular platform!
            let stopX = platCx;
            if (tier === 'dead-center') {
              stopX = platCx;
            } else if (tier === 'in-zone') {
              const offsetFrac = dir === 'in-zone' && cur.targetPopularity !== null && cur.targetPopularity < cur.zone.bullseye ? -0.26 : 0.26;
              stopX = platCx + platRx * offsetFrac;
            } else if (tier === 'close') {
              stopX = platCx + platRx * 0.89;
            } else if (tier === 'warm') {
              stopX = platCx + platRx * 0.96;
            } else {
              // Way-off overshoot: rolls right past the far rim!
              stopX = platCx + platRx * 1.18;
            }

            if (rollT < 1) {
              // Way-off overshoots faster without full deceleration
              const rollCurve = tier === 'way-off' ? clamp(rollT * 1.25, 0, 1) : decel;
              sim.planeX = leftEntryX + (stopX - leftEntryX) * rollCurve;
              sim.planeY = deckY;
              sim.planePitch = 0;

              // Way-off overshoot drops off the edge early!
              if (tier === 'way-off' && sim.planeX >= platCx + platRx * 1.02) {
                const fallT = clamp((sim.planeX - (platCx + platRx * 1.02)) / (platRx * 0.22), 0, 1);
                sim.planeY = deckY + fallT * 36;
                sim.planePitch = fallT * 0.7;
                if (fallT >= 0.85 && !sim.splashed) {
                  sim.splashed = true;
                  sim.planeAlpha = 0;
                  sim.shakeMag = 16;
                  sound.playWaterSplash(true);
                  spawnSplash(sim.planeX + 10, platCy + 10, true);
                  sim.calloutText = 'OVERSHOT';
                  sim.calloutColor = '#fda4af';
                  sim.calloutAlpha = 1;
                }
              }
            } else {
              // Post-roll verdict phase (e >= 2.25s)
              const postT = e - (descentDur + rollDur);

              if (tier === 'dead-center') {
                sim.planeX = stopX;
                sim.planeY = deckY;
                sim.planePitch = 0;
                if (!sim.verdictFired) {
                  sim.verdictFired = true;
                  sim.hitstopMs = 110;
                  sim.goldFlash = 0.55;
                  sim.shakeMag = 5.5;
                  sim.platformGlowRing = 'bullseye';
                  sound.playTier('dead-center');
                  sim.ripples.push(
                    { x: platCx, y: platCy, rx: 14, maxRx: platRx * 1.25, alpha: 0.95, color: '#fde047', lineWidth: 3.5 },
                    { x: platCx, y: platCy, rx: 8, maxRx: platRx * 0.85, alpha: 0.85, color: cur.effect.ringColor, lineWidth: 2.2 }
                  );
                  spawnBurst(platCx, deckY, 44, ['#fde047', '#f59e42', '#ffffff', ...cur.effect.particleColors], 'star', [1.8, 6.2], [2, 4.5]);
                  sim.calloutText = 'DEAD CENTER';
                  sim.calloutColor = '#fde047';
                  sim.calloutAlpha = 1;
                }
              } else if (tier === 'in-zone') {
                sim.planeX = stopX;
                sim.planeY = deckY;
                sim.planePitch = 0;
                if (!sim.verdictFired) {
                  sim.verdictFired = true;
                  sim.platformGlowRing = 'sweet';
                  sound.playTier('in-zone');
                  sim.ripples.push({ x: platCx, y: platCy, rx: 16, maxRx: platRx * 0.9, alpha: 0.85, color: '#f59e42', lineWidth: 2.6 });
                  spawnBurst(stopX, deckY, 24, ['#fbbf24', '#f59e42', '#fdf6ec'], 'star', [1.2, 4.2], [1.8, 3.6]);
                  sim.calloutText = 'SWEET SPOT';
                  sim.calloutColor = '#fbbf24';
                  sim.calloutAlpha = 1;
                }
              } else if (tier === 'close') {
                // Tense edge teeter -> barely holds on!
                sim.planeX = stopX;
                sim.planeY = deckY;
                if (!sim.teeterFired) {
                  sim.teeterFired = true;
                  sim.platformGlowRing = 'edge';
                  sound.playEdgeTeeter();
                }
                if (postT < 0.55) {
                  sim.planePitch = Math.sin((postT / 0.55) * Math.PI * 2.2) * 0.24 * (1 - postT / 0.55);
                } else {
                  sim.planePitch = 0.04;
                  if (!sim.verdictFired) {
                    sim.verdictFired = true;
                    sound.playTier('close');
                    sim.calloutText = 'BARELY HELD';
                    sim.calloutColor = '#f59e42';
                    sim.calloutAlpha = 1;
                  }
                }
              } else if (tier === 'warm') {
                // Tense edge teeter -> tips off into water with SPLASH!
                if (!sim.teeterFired) {
                  sim.teeterFired = true;
                  sim.platformGlowRing = 'edge';
                  sound.playEdgeTeeter();
                }
                if (postT < 0.45) {
                  sim.planeX = stopX;
                  sim.planeY = deckY;
                  sim.planePitch = 0.14 + Math.sin(postT * 18) * 0.1 + postT * 0.45;
                } else if (postT < 0.78) {
                  const fall = (postT - 0.45) / 0.33;
                  sim.planeX = stopX + fall * 28;
                  sim.planeY = deckY + fall * fall * 38;
                  sim.planePitch = 0.45 + fall * 0.7;
                } else if (!sim.splashed) {
                  sim.splashed = true;
                  sim.planeAlpha = 0;
                  sim.shakeMag = 12;
                  sound.playWaterSplash(false);
                  spawnSplash(stopX + 26, platCy + 10, false);
                  sim.calloutText = 'TIPPED OVER';
                  sim.calloutColor = '#fb923c';
                  sim.calloutAlpha = 1;
                }
              }
            }
          }

          // Calm, digestible linger before revealing bottom Next sheet
          if (e >= 3.3) {
            sim.revealActive = false;
            callbacksRef.current.onRevealComplete?.();
          }
        }
      } else if (cur.phase === 'settled') {
        showAfterburner = false;
        sim.speedMult = 0.2;
        sim.camZoom += (1.03 - sim.camZoom) * Math.min(1, dt * 2.5);
        sim.platformEnter = 1;
      } else if (cur.phase === 'finale' && sim.finaleActive) {
        sim.finaleElapsed += dt;
        const e = sim.finaleElapsed;
        const barrierX = W * 0.68;

        if (!sim.barrierShattered) {
          // Smooth takeoff climb from platform into the sunset barrier!
          const p = clamp(e / 1.25, 0, 1);
          sim.planeX = W * 0.18 + (barrierX - W * 0.18) * easeInOutCubic(p);
          sim.planeY = H * 0.58 - p * (H * 0.18);
          sim.planePitch = -0.14;
          sim.speedMult = 1.2 + p * 1.1;
          sim.camZoom = 1 + p * 0.05;
          if (p >= 0.96) {
            sim.barrierShattered = true;
            sim.hitstopMs = 120;
            sim.shakeMag = 14;
            sim.goldFlash = 0.5;
            sound.playCrateDrop();
            sim.ripples.push({
              x: barrierX,
              y: sim.planeY,
              rx: 12,
              maxRx: 200,
              alpha: 0.95,
              color: cur.rarityMeta.color,
              lineWidth: 4,
            });
            spawnBurst(barrierX, sim.planeY, 64, [cur.rarityMeta.color, '#fdf6ec', '#fde047', ...cur.effect.particleColors], 'star', [2.2, 7.6], [2.4, 5.6]);
          }
        } else {
          // Plane streaks off cleanly while Supply Drop drifts slowly & gracefully down on its parachute!
          sim.planeX += dt * (W * 0.72);
          const crateTargetY = H * 0.52;
          sim.crateY += (crateTargetY - sim.crateY) * Math.min(1, dt * 1.8);
          sim.camZoom += (1 - sim.camZoom) * Math.min(1, dt * 2.5);
        }

        if (e >= 3.35) {
          sim.finaleActive = false;
          callbacksRef.current.onFinaleComplete?.();
        }
      } else if (cur.phase === 'crate-ready') {
        showAfterburner = false;
        sim.crateY = H * 0.52 + Math.sin(sim.t * 2.2) * 7;
        sim.platformEnter = 1;
      }

      if (!cur.ambientOnly) {
        sound.setCruiseThrottle(sim.speedMult);
      }

      // Contrail while airborne
      if (showAfterburner && sim.planeAlpha > 0.5 && sim.planeX > -20 && sim.planeX < W + 40) {
        const trailCol = rRank >= 1 ? cur.rarityMeta.color : cur.contrail.primary;
        sim.particles.push({
          x: sim.planeX - 34,
          y: sim.planeY + (Math.random() - 0.5) * 3.5,
          vx: -2.4 * sim.speedMult - Math.random() * 0.9,
          vy: (Math.random() - 0.5) * 0.3,
          size: cur.contrail.style === 'sparkle' ? 2.4 + Math.random() * 2.2 : 2.8 + Math.random() * 2.5,
          alpha: 0.72,
          decay: 0.022,
          color: Math.random() > 0.35 ? cur.contrail.primary : trailCol,
          kind: cur.contrail.style === 'sparkle' ? 'star' : 'contrail',
        });
      }

      sim.shakeMag *= Math.pow(0.05, dt);
      if (sim.shakeMag < 0.2) sim.shakeMag = 0;
      sim.goldFlash = Math.max(0, sim.goldFlash - dt * 1.3);
      sim.upgradeFlash = Math.max(0, sim.upgradeFlash - dt * 1.4);
      sim.calloutAlpha = Math.max(0, sim.calloutAlpha - dt * 0.32);

      // ===== RENDER =====
      ctx.save();
      if (sim.camZoom !== 1 || sim.shakeMag > 0) {
        const sx = sim.shakeMag > 0 ? (Math.random() - 0.5) * sim.shakeMag : 0;
        const sy = sim.shakeMag > 0 ? (Math.random() - 0.5) * sim.shakeMag : 0;
        ctx.translate(W / 2 + sx, H / 2 + sy);
        ctx.scale(sim.camZoom, sim.camZoom);
        ctx.translate(-W / 2, -H / 2);
      }

      const pal = DUSK_PALETTES[Math.min(DUSK_PALETTES.length - 1, rRank)];

      // 1. Golden-Hour Dusk Sky
      const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
      sky.addColorStop(0, pal[0]);
      sky.addColorStop(0.55, pal[1]);
      sky.addColorStop(1, pal[2]);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, horizonY + 2);

      // Low sunset sun disc + atmospheric alpenglow halo
      const sunX = W * 0.74;
      const sunY = horizonY - 12;
      const sunHalo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, W * 0.55);
      sunHalo.addColorStop(0, pal[5]);
      sunHalo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sunHalo;
      ctx.fillRect(0, 0, W, horizonY + 40);

      ctx.fillStyle = 'rgba(255, 244, 224, 0.85)';
      ctx.beginPath();
      ctx.arc(sunX, sunY, 18, 0, Math.PI * 2);
      ctx.fill();

      // Twinkling upper dusk stars
      for (const st of sim.stars) {
        const a = 0.18 + 0.4 * Math.sin(sim.t * 1.8 + st.tw);
        ctx.fillStyle = `rgba(253, 246, 236, ${a})`;
        ctx.beginPath();
        ctx.arc(st.x * W, st.y * horizonY, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft warm clouds
      for (const cl of sim.clouds) {
        ctx.fillStyle = `rgba(253, 230, 210, ${cl.alpha})`;
        ctx.beginPath();
        ctx.roundRect(cl.x, cl.y, cl.w, cl.h, cl.h / 2);
        ctx.fill();
      }

      // Distant dusk horizon silhouettes
      ctx.fillStyle = 'rgba(22, 18, 34, 0.55)';
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      for (let x = 0; x <= W + 40; x += 34) {
        const wx = x + sim.horizonOffset;
        const mh = 18 + Math.sin(wx * 0.012) * 12 + Math.cos(wx * 0.028) * 6;
        ctx.lineTo(x, horizonY - mh);
      }
      ctx.lineTo(W, horizonY);
      ctx.closePath();
      ctx.fill();

      // 2. Shimmering Golden-Hour Ocean
      const water = ctx.createLinearGradient(0, horizonY, 0, H);
      water.addColorStop(0, pal[3]);
      water.addColorStop(1, pal[4]);
      ctx.fillStyle = water;
      ctx.fillRect(0, horizonY, W, H - horizonY);

      // Horizon glint line
      ctx.strokeStyle = 'rgba(253, 224, 180, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(W, horizonY);
      ctx.stroke();

      // Animated shimmering sunset reflections on the water
      for (let i = 0; i < 14; i++) {
        const frac = (i + 0.5) / 14;
        const wy = horizonY + 8 + frac * (H - horizonY - 16);
        const rw = 26 + (1 - frac) * 55 + Math.sin(sim.t * 2.2 + i * 1.7) * 10;
        const rxOff = Math.sin(sim.t * 1.4 + i * 2.1) * 14;
        ctx.fillStyle = `rgba(253, 220, 175, ${0.18 * (1 - frac * 0.65)})`;
        ctx.beginPath();
        ctx.roundRect(sunX - rw / 2 + rxOff, wy, rw, 2.2, 2);
        ctx.fill();
      }

      // 3. Circular Ocean Landing Platform
      if (!cur.ambientOnly && sim.platformEnter > 0.01) {
        const drawCx = W + platRx + (platCx - (W + platRx)) * sim.platformEnter;
        drawPlatform(drawCx, platCy, platRx, platRy, sim.platformGlowRing, sim.t);

        // Dynamic cast shadow of the plane on the platform deck!
        if (sim.planeAlpha > 0.1 && Math.abs(sim.planeX - drawCx) < platRx * 0.98) {
          const heightAbove = Math.max(0, platCy - 14 - sim.planeY);
          const shadowScale = clamp(1 - heightAbove / 260, 0.25, 1);
          ctx.fillStyle = `rgba(8, 6, 14, ${0.42 * shadowScale})`;
          ctx.beginPath();
          ctx.ellipse(sim.planeX, platCy + 4, 34 * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 4. Dusk Cloud Barrier during Finale before shatter
      if (!cur.ambientOnly && cur.phase === 'finale' && sim.finaleActive && !sim.barrierShattered) {
        const bx = W * 0.68;
        const bGrad = ctx.createLinearGradient(bx - 24, 0, bx + 24, 0);
        bGrad.addColorStop(0, 'rgba(255,255,255,0)');
        bGrad.addColorStop(0.5, cur.rarityMeta.color + 'dd');
        bGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = bGrad;
        ctx.fillRect(bx - 24, 0, 48, horizonY);
      }

      // 5. Ripples / Shockwaves
      for (let i = sim.ripples.length - 1; i >= 0; i--) {
        const rp = sim.ripples[i];
        rp.rx += (rp.maxRx - rp.rx) * 0.08 + 1.4;
        rp.alpha -= 0.022;
        if (rp.alpha <= 0 || rp.rx >= rp.maxRx) {
          sim.ripples.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, rp.alpha);
        ctx.strokeStyle = rp.color;
        ctx.lineWidth = rp.lineWidth;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rp.rx, rp.rx * 0.28, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 6. Particles (contrails, water splash, deck dust, starbursts)
      for (let i = sim.particles.length - 1; i >= 0; i--) {
        const p = sim.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.kind === 'water') p.vy += 0.22;
        if (p.kind === 'dust') p.vy -= 0.02;
        p.alpha -= p.decay;
        if (p.alpha <= 0) {
          sim.particles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 7. 3D Plane
      if (cur.phase !== 'crate-ready') {
        drawPlane3D(
          sim.planeX,
          sim.planeY,
          sim.planePitch,
          sim.planeAlpha,
          cur.skinId,
          cur.skin,
          cur.rarityMeta.color,
          rRank,
          cur.rarityState.buffCharge,
          sim.t,
          showAfterburner
        );
      }

      // 8. 3D Parachute Supply Drop Crate (Finale descent + gentle bobbing wait)
      if (!cur.ambientOnly && ((cur.phase === 'finale' && sim.barrierShattered) || cur.phase === 'crate-ready')) {
        drawParachuteCrate3D(W * 0.5, sim.crateY, cur.rarityMeta);
      }

      // 9. Flashes
      if (sim.goldFlash > 0) {
        ctx.fillStyle = `rgba(253, 224, 71, ${sim.goldFlash * 0.26})`;
        ctx.fillRect(0, 0, W, H);
      }
      if (sim.upgradeFlash > 0) {
        ctx.fillStyle = sim.upgradeColor + Math.round(sim.upgradeFlash * 32).toString(16).padStart(2, '0');
        ctx.fillRect(0, 0, W, H);
      }

      // 10. Clean Floating Verdict Callout
      if (!cur.ambientOnly && sim.calloutAlpha > 0.02 && sim.calloutText) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, sim.calloutAlpha * 1.4);
        ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(12, 10, 18, 0.72)';
        ctx.fillText(sim.calloutText, W / 2 + 1, H * 0.30 + 2);
        ctx.fillStyle = sim.calloutColor;
        ctx.fillText(sim.calloutText, W / 2, H * 0.30);
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <div ref={wrapRef} className={`flight-viewport ${ambientOnly ? 'ambient' : ''}`}>
      <canvas
        ref={canvasRef}
        className="flight-canvas-full"
        aria-label="Plane landing flight scene"
      />
    </div>
  );
}
