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
  pylonSpriteUrl,
} from '../engine/sprites';

export type FlightPhase = 'cruising' | 'revealing' | 'settled' | 'finale';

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
  kind: 'contrail' | 'spark' | 'smoke' | 'fire' | 'star' | 'debris' | 'streak';
}

interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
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
  layer: number;
}

const SKY_PALETTES: [string, string, string][] = [
  ['#091426', '#132a4a', '#2a4c74'], // Common: crisp twilight blue
  ['#071b24', '#0e363c', '#1c5a52'], // Uncommon: emerald aurora
  ['#07152e', '#0d3163', '#1d5d96'], // Rare: electric stratosphere
  ['#120c2b', '#2b1859', '#5a2b82'], // Epic: cosmic violet dusk
  ['#1a1208', '#452a0c', '#8c5616'], // Legendary: radiant solar gold
];

function popToY(pop: number, height: number): number {
  const padTop = Math.max(66, height * 0.18);
  const padBot = Math.max(44, height * 0.14);
  const clamped = Math.max(0, Math.min(100, pop));
  return padTop + ((100 - clamped) / 100) * (height - padTop - padBot);
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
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
    w: 560,
    h: 400,
    planeX: 150,
    planeY: 200,
    planePitch: 0,
    speedMult: 1,
    camZoom: 1,
    shakeMag: 0,
    redFlash: 0,
    goldFlash: 0,
    upgradeFlash: 0,
    upgradeColor: '#34d399',
    hitstopMs: 0,
    takeoffProgress: 0,
    lastRarityRank: 0,
    // Reveal
    revealActive: false,
    revealElapsed: 0,
    impactTriggered: false,
    bridgeX: 700,
    startY: 200,
    targetY: 200,
    livePopVal: 50,
    calloutText: '',
    calloutColor: '#34d399',
    calloutAlpha: 0,
    // Finale
    finaleActive: false,
    finaleElapsed: 0,
    barrierShattered: false,
    crateY: -90,
    // World
    particles: [] as Particle[],
    shockwaves: [] as Shockwave[],
    clouds: [] as Cloud[],
    stars: [] as { x: number; y: number; r: number; tw: number }[],
    ridgeOffset1: 0,
    ridgeOffset2: 0,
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

  // Trigger subtle visual pulse when rarity upgrades
  useEffect(() => {
    const sim = simRef.current;
    const rank = RARITY_META[rarityState.rarity].rank;
    if (rank > sim.lastRarityRank) {
      sim.upgradeFlash = 0.85;
      sim.upgradeColor = RARITY_META[rarityState.rarity].color;
      sim.shockwaves.push({
        x: sim.planeX,
        y: sim.planeY,
        r: 12,
        maxR: 150,
        alpha: 0.9,
        color: RARITY_META[rarityState.rarity].color,
        lineWidth: 3.2,
      });
    }
    sim.lastRarityRank = rank;
  }, [rarityState.rarity]);

  // Reset per round
  useEffect(() => {
    const sim = simRef.current;
    sim.revealActive = false;
    sim.revealElapsed = 0;
    sim.impactTriggered = false;
    sim.finaleActive = false;
    sim.finaleElapsed = 0;
    sim.barrierShattered = false;
    sim.speedMult = 1;
    sim.calloutAlpha = 0;
    sim.takeoffProgress = ambientOnly ? 1 : 0;
  }, [roundKey, ambientOnly]);

  // Trigger reveal or finale
  useEffect(() => {
    const sim = simRef.current;
    if (phase === 'revealing') {
      sim.revealActive = true;
      sim.revealElapsed = 0;
      sim.impactTriggered = false;
      sim.bridgeX = sim.w + 90;
      sim.startY = sim.planeY;
      const pop = targetPopularity ?? 50;
      sim.targetY = popToY(pop, sim.h);
      sim.calloutAlpha = 0;
    } else if (phase === 'finale') {
      sim.finaleActive = true;
      sim.finaleElapsed = 0;
      sim.barrierShattered = false;
      sim.crateY = -90;
      sim.speedMult = 2.05;
      sim.calloutAlpha = 0;
    }
  }, [phase, targetPopularity]);

  // Responsive ResizeObserver + 60fps loop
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
      for (let i = 0; i < 12; i++) {
        const layer = i % 2;
        sim.clouds.push({
          x: Math.random() * 640,
          y: 30 + Math.random() * 280,
          w: (layer === 0 ? 64 : 96) + Math.random() * 88,
          h: (layer === 0 ? 18 : 26) + Math.random() * 18,
          speed: layer === 0 ? 0.25 + Math.random() * 0.3 : 0.6 + Math.random() * 0.45,
          alpha: layer === 0 ? 0.08 : 0.14,
          layer,
        });
      }
      for (let i = 0; i < 36; i++) {
        sim.stars.push({
          x: Math.random(),
          y: Math.random() * 0.55,
          r: 0.6 + Math.random() * 1.3,
          tw: Math.random() * Math.PI * 2,
        });
      }
    }

    let rafId = 0;
    let lastTs = performance.now();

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
          decay: 0.015 + Math.random() * 0.02,
          color: colors[Math.floor(Math.random() * colors.length)],
          kind,
        });
      }
    };

    const drawPlane3D = (
      cx: number,
      cy: number,
      pitch: number,
      skinIdVal: string,
      s: typeof skin,
      auraColor: string,
      rarityRank: number,
      buffCharge: number,
      t: number
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(pitch);

      // 1. Visual-only Rarity Aura (grows in intensity & complexity by tier!)
      if (rarityRank >= 1 || buffCharge > 0) {
        const pulse = 1 + Math.sin(t * 4.8) * 0.08;
        const col = rarityRank >= 1 ? auraColor : '#34d399';
        const auraR = (38 + rarityRank * 10) * pulse;
        const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, auraR);
        grad.addColorStop(0, col + (rarityRank >= 3 ? '68' : rarityRank >= 1 ? '48' : '28'));
        grad.addColorStop(0.55, col + '1c');
        grad.addColorStop(1, col + '00');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, auraR, 0, Math.PI * 2);
        ctx.fill();

        // Rare / Epic / Legendary slipstream rings
        if (rarityRank >= 2) {
          ctx.strokeStyle = col;
          ctx.globalAlpha = 0.42 + Math.sin(t * 6) * 0.16;
          ctx.lineWidth = rarityRank >= 4 ? 2.2 : 1.5;
          ctx.beginPath();
          ctx.ellipse(2, 0, 44 + rarityRank * 4, 18 + rarityRank * 1.5, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        // Legendary orbiting stardust motes
        if (rarityRank >= 4) {
          for (let i = 0; i < 4; i++) {
            const a = t * 3.2 + (i * Math.PI) / 2;
            const ox = Math.cos(a) * 48;
            const oy = Math.sin(a) * 20;
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(ox, oy, 2.3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // 2. Dynamic Engine Afterburner Cone
      const flameLen = (18 + Math.sin(t * 42) * 5) * sim.speedMult;
      const flameGrad = ctx.createLinearGradient(-32 - flameLen, 0, -28, 0);
      flameGrad.addColorStop(0, 'rgba(255,255,255,0)');
      flameGrad.addColorStop(0.45, rarityRank >= 2 ? auraColor : s.engineGlow);
      flameGrad.addColorStop(1, '#ffffff');
      ctx.fillStyle = flameGrad;
      ctx.beginPath();
      ctx.moveTo(-28, -5);
      ctx.lineTo(-32 - flameLen, 0);
      ctx.lineTo(-28, 5);
      ctx.closePath();
      ctx.fill();

      // 3. Blender 3D Plane Sprite (or crisp fallback while loading first frame)
      const img = getCachedSprite(planeSpriteUrl(skinIdVal));
      const drawW = 104;
      const drawH = 52;
      if (img) {
        ctx.save();
        if (rarityRank >= 1) {
          ctx.shadowColor = auraColor;
          ctx.shadowBlur = 10 + rarityRank * 5;
        } else {
          ctx.shadowColor = 'rgba(0,0,0,0.45)';
          ctx.shadowBlur = 12;
          ctx.shadowOffsetY = 6;
        }
        ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();
      } else {
        ctx.fillStyle = s.bodyColor;
        ctx.beginPath();
        ctx.moveTo(-26, -6);
        ctx.lineTo(28, 0);
        ctx.lineTo(-26, 6);
        ctx.closePath();
        ctx.fill();
      }

      // 4. Subtle visual buff-charge pips right below the tail (zero text!)
      if (!propsRef.current.ambientOnly && buffCharge > 0) {
        for (let i = 0; i < 2; i++) {
          ctx.fillStyle = i < buffCharge ? '#34d399' : 'rgba(255,255,255,0.22)';
          ctx.beginPath();
          ctx.arc(-20 + i * 9, 24, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    };

    const drawBridge3D = (bx: number, z: TargetZone, H: number) => {
      const gapTop = popToY(z.max, H);
      const gapBot = popToY(z.min, H);
      const bullY = popToY(z.bullseye, H);
      const pylonW = 46;

      const topImg = getCachedSprite(pylonSpriteUrl('top'));
      const botImg = getCachedSprite(pylonSpriteUrl('bot'));

      // Glowing sweet-spot portal curtain between the pylons
      const portalGrad = ctx.createLinearGradient(bx - 28, gapTop, bx + 28, gapTop);
      portalGrad.addColorStop(0, 'rgba(52, 211, 153, 0)');
      portalGrad.addColorStop(0.5, 'rgba(52, 211, 153, 0.28)');
      portalGrad.addColorStop(1, 'rgba(52, 211, 153, 0)');
      ctx.fillStyle = portalGrad;
      ctx.fillRect(bx - 28, gapTop, 56, Math.max(8, gapBot - gapTop));

      // Top 3D pylon
      if (topImg) {
        ctx.drawImage(topImg, bx - pylonW / 2, gapTop - Math.max(gapTop + 10, 220), pylonW, Math.max(gapTop + 10, 220));
      } else {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(bx - 16, 0, 32, gapTop);
      }

      // Bottom 3D pylon
      if (botImg) {
        ctx.drawImage(botImg, bx - pylonW / 2, gapBot, pylonW, Math.max(H - gapBot + 10, 220));
      } else {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(bx - 16, gapBot, 32, H - gapBot);
      }

      // Crisp golden bullseye laser beam inside the gate
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(bx - 26, bullY);
      ctx.lineTo(bx + 26, bullY);
      ctx.stroke();
      ctx.setLineDash([]);
    };

    const drawParachuteCrate3D = (cx: number, cy: number, rMeta: typeof rarityMeta) => {
      ctx.save();
      ctx.translate(cx, cy);

      // Parachute canopy
      const chuteGrad = ctx.createLinearGradient(0, -68, 0, -40);
      chuteGrad.addColorStop(0, '#f8fafc');
      chuteGrad.addColorStop(1, rMeta.color);
      ctx.fillStyle = chuteGrad;
      ctx.beginPath();
      ctx.arc(0, -42, 38, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();

      // Suspension lines
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.65)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-32, -42);
      ctx.lineTo(-14, -14);
      ctx.moveTo(0, -42);
      ctx.lineTo(0, -14);
      ctx.moveTo(32, -42);
      ctx.lineTo(14, -14);
      ctx.stroke();

      // Rarity glow behind crate
      const glow = ctx.createRadialGradient(0, 6, 4, 0, 6, 56);
      glow.addColorStop(0, rMeta.color + 'aa');
      glow.addColorStop(1, rMeta.color + '00');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 6, 56, 0, Math.PI * 2);
      ctx.fill();

      const img = getCachedSprite(crateSpriteUrl(rMeta.id));
      if (img) {
        ctx.drawImage(img, -34, -26, 68, 68);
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
      const rRank = cur.rarityMeta.rank;
      const anchorX = cur.ambientOnly ? W * 0.44 : Math.max(96, W * 0.27);

      // Update parallax world
      sim.ridgeOffset1 = (sim.ridgeOffset1 + dt * 24 * sim.speedMult) % W;
      sim.ridgeOffset2 = (sim.ridgeOffset2 + dt * 52 * sim.speedMult) % W;
      for (const cl of sim.clouds) {
        cl.x -= cl.speed * sim.speedMult * (dt * 60);
        if (cl.x + cl.w < -20) {
          cl.x = W + 30;
          cl.y = 26 + Math.random() * (H - 80);
        }
      }

      // Update plane kinematics
      if (cur.phase === 'cruising' || cur.phase === 'settled') {
        sim.takeoffProgress = Math.min(1, sim.takeoffProgress + dt * 1.65);
        const easeTakeoff = 1 - Math.pow(1 - sim.takeoffProgress, 3);
        const cruiseY = cur.ambientOnly
          ? H * 0.52 + Math.sin(sim.t * 1.8) * 10
          : cur.phase === 'settled' && cur.targetPopularity !== null
            ? popToY(cur.targetPopularity, H)
            : popToY(cur.zone.bullseye, H) + Math.sin(sim.t * 2.1) * 9;
        const targetY = H + 30 + (cruiseY - (H + 30)) * easeTakeoff;
        const dy = targetY - sim.planeY;
        sim.planeY += dy * Math.min(1, dt * 6);
        sim.planeX += (anchorX - sim.planeX) * Math.min(1, dt * 5);
        sim.planePitch = clamp(dy * 0.015, -0.32, 0.32);
        sim.speedMult += (1 - sim.speedMult) * Math.min(1, dt * 3);
        sim.camZoom += (1 - sim.camZoom) * Math.min(1, dt * 4);
      } else if (cur.phase === 'revealing' && sim.revealActive) {
        sim.revealElapsed += dt;
        const duration = 1.6;
        const approachDur = 0.82;
        const progress = Math.min(1, sim.revealElapsed / duration);

        sim.bridgeX = W + 70 - (sim.revealElapsed / approachDur) * (W + 70 - anchorX);

        const steerT = clamp(sim.revealElapsed / (approachDur * 0.88), 0, 1);
        const eased = 1 - Math.pow(1 - steerT, 3);
        const prevY = sim.planeY;
        sim.planeY = sim.startY + (sim.targetY - sim.startY) * eased;
        sim.planePitch = clamp((sim.planeY - prevY) * 0.14, -0.44, 0.44);
        sim.livePopVal = Math.round((50 + ((cur.targetPopularity ?? 0) - 50) * eased) * 10) / 10;

        if (!sim.impactTriggered && sim.bridgeX <= sim.planeX + 18) {
          sim.impactTriggered = true;
          const tier = cur.evaluation?.tier ?? 'way-off';

          if (tier === 'dead-center') {
            sim.hitstopMs = 85;
            sim.camZoom = 1.07;
            sim.goldFlash = 0.55;
            sim.speedMult = 1.95;
            sim.shakeMag = 6;
            sim.calloutText = 'DEAD CENTER';
            sim.calloutColor = '#facc15';
            sim.calloutAlpha = 1;
            sim.shockwaves.push(
              { x: sim.planeX + 14, y: sim.planeY, r: 10, maxR: 165, alpha: 0.95, color: '#facc15', lineWidth: 3.8 },
              { x: sim.planeX + 14, y: sim.planeY, r: 6, maxR: 115, alpha: 0.85, color: cur.effect.ringColor, lineWidth: 2.5 }
            );
            spawnBurst(sim.planeX + 16, sim.planeY, 52, ['#facc15', '#fef08a', ...cur.effect.particleColors], 'star', [2, 7], [2, 4.8]);
          } else if (tier === 'in-zone') {
            sim.camZoom = 1.035;
            sim.speedMult = 1.5;
            sim.shakeMag = 2.5;
            sim.calloutText = 'SWEET SPOT';
            sim.calloutColor = '#34d399';
            sim.calloutAlpha = 1;
            sim.shockwaves.push({
              x: sim.planeX + 14,
              y: sim.planeY,
              r: 8,
              maxR: 120,
              alpha: 0.9,
              color: cur.effect.ringColor,
              lineWidth: 2.8,
            });
            spawnBurst(sim.planeX + 14, sim.planeY, 32, ['#34d399', ...cur.effect.particleColors], 'star', [1.4, 5.2], [1.8, 4]);
          } else if (tier === 'close') {
            sim.shakeMag = 7.5;
            sim.speedMult = 0.78;
            sim.planePitch = (sim.planeY < popToY(cur.zone.bullseye, H) ? 1 : -1) * 0.4;
            sim.calloutText = 'CLIPPED';
            sim.calloutColor = '#f59e0b';
            sim.calloutAlpha = 1;
            spawnBurst(sim.planeX + 20, sim.planeY, 26, ['#fbbf24', '#f97316', '#ffffff'], 'spark', [1.8, 5.8], [1.6, 3.2]);
            spawnBurst(sim.planeX + 4, sim.planeY, 10, ['#94a3b8', '#64748b'], 'smoke', [0.4, 1.6], [5, 10]);
          } else if (tier === 'warm') {
            sim.shakeMag = 11;
            sim.speedMult = 0.55;
            sim.redFlash = 0.28;
            sim.planePitch = 0.46;
            sim.calloutText = 'DAMAGED';
            sim.calloutColor = '#fb923c';
            sim.calloutAlpha = 1;
            spawnBurst(sim.planeX + 20, sim.planeY, 32, ['#fb923c', '#f43f5e', '#facc15'], 'spark', [2, 6], [2, 3.8]);
            spawnBurst(sim.planeX, sim.planeY, 16, ['#64748b', '#475569'], 'smoke', [0.5, 2], [6, 12]);
          } else {
            sim.shakeMag = 18;
            sim.speedMult = 0.35;
            sim.redFlash = 0.55;
            sim.planePitch = 0.62;
            sim.calloutText = tier === 'timeout' ? 'STALLED' : 'IMPACT';
            sim.calloutColor = '#f43f5e';
            sim.calloutAlpha = 1;
            sim.shockwaves.push({
              x: sim.planeX + 16,
              y: sim.planeY,
              r: 8,
              maxR: 110,
              alpha: 0.92,
              color: '#f43f5e',
              lineWidth: 3.8,
            });
            spawnBurst(sim.planeX + 16, sim.planeY, 40, ['#f43f5e', '#fb923c', '#facc15', '#ffffff'], 'fire', [1.6, 6.4], [3.5, 9]);
            spawnBurst(sim.planeX + 14, sim.planeY, 22, ['#475569', '#1e293b', '#94a3b8'], 'debris', [2.2, 6.8], [2.5, 5]);
          }
        }

        if (progress >= 1) {
          sim.revealActive = false;
          callbacksRef.current.onRevealComplete?.();
        }
      } else if (cur.phase === 'finale' && sim.finaleActive) {
        sim.finaleElapsed += dt;
        const barrierX = W * 0.64;
        if (!sim.barrierShattered) {
          sim.planeX += dt * (W * 0.65);
          sim.planeY += (H * 0.48 - sim.planeY) * Math.min(1, dt * 6);
          sim.planePitch = -0.06;
          if (sim.planeX >= barrierX - 24) {
            sim.barrierShattered = true;
            sim.shakeMag = 14;
            sim.camZoom = 1.08;
            sim.goldFlash = 0.55;
            sound.playCrateDrop();
            sim.shockwaves.push(
              { x: barrierX, y: sim.planeY, r: 12, maxR: 210, alpha: 1, color: cur.rarityMeta.color, lineWidth: 4.5 },
              { x: barrierX, y: sim.planeY, r: 8, maxR: 145, alpha: 0.9, color: '#ffffff', lineWidth: 2.5 }
            );
            spawnBurst(barrierX, sim.planeY, 68, [cur.rarityMeta.color, '#ffffff', ...cur.effect.particleColors], 'star', [2.4, 8], [2.5, 6]);
          }
        } else {
          sim.planeX += dt * (W * 0.85);
          sim.crateY = Math.min(H * 0.54, sim.crateY + dt * (H * 0.48));
          sim.camZoom += (1 - sim.camZoom) * Math.min(1, dt * 3);
        }

        if (sim.finaleElapsed >= 2.25) {
          sim.finaleActive = false;
          callbacksRef.current.onFinaleComplete?.();
        }
      }

      if (!cur.ambientOnly) {
        sound.setCruiseThrottle(sim.speedMult);
      }

      // Continuous contrail + speed streaks + damage smoke
      if (sim.planeX > -30 && sim.planeX < W + 60) {
        const trailCol = rRank >= 1 ? cur.rarityMeta.color : cur.contrail.primary;
        sim.particles.push({
          x: sim.planeX - 34,
          y: sim.planeY + (Math.random() - 0.5) * 4,
          vx: -2.8 * sim.speedMult - Math.random() * 1.1,
          vy: (Math.random() - 0.5) * 0.35,
          size: cur.contrail.style === 'sparkle' ? 2.6 + Math.random() * 2.4 : 3.0 + Math.random() * 2.8,
          alpha: 0.78,
          decay: 0.024,
          color: Math.random() > 0.35 ? cur.contrail.primary : trailCol,
          kind: cur.contrail.style === 'sparkle' ? 'star' : 'contrail',
        });

        // Subtle high-speed wind streaks
        if (sim.speedMult > 1.25 && Math.random() < 0.45) {
          sim.particles.push({
            x: W + 10,
            y: Math.random() * H,
            vx: -11 * sim.speedMult,
            vy: 0,
            size: 18 + Math.random() * 28,
            alpha: 0.22,
            decay: 0.03,
            color: '#e2e8f0',
            kind: 'streak',
          });
        }

        if (!cur.ambientOnly && cur.rarityState.damageLevel >= 2 && Math.random() < 0.34) {
          sim.particles.push({
            x: sim.planeX - 18,
            y: sim.planeY + 4,
            vx: -1.6 - Math.random(),
            vy: -0.5 - Math.random() * 0.6,
            size: 5 + Math.random() * 5,
            alpha: 0.42,
            decay: 0.016,
            color: '#64748b',
            kind: 'smoke',
          });
        }
      }

      sim.shakeMag *= Math.pow(0.05, dt);
      if (sim.shakeMag < 0.2) sim.shakeMag = 0;
      sim.redFlash = Math.max(0, sim.redFlash - dt * 1.5);
      sim.goldFlash = Math.max(0, sim.goldFlash - dt * 1.5);
      sim.upgradeFlash = Math.max(0, sim.upgradeFlash - dt * 1.6);
      sim.calloutAlpha = Math.max(0, sim.calloutAlpha - dt * 0.55);

      // ===== RENDER =====
      ctx.save();

      // Dynamic camera zoom + shake
      if (sim.camZoom !== 1 || sim.shakeMag > 0) {
        const sx = sim.shakeMag > 0 ? (Math.random() - 0.5) * sim.shakeMag : 0;
        const sy = sim.shakeMag > 0 ? (Math.random() - 0.5) * sim.shakeMag : 0;
        ctx.translate(W / 2 + sx, H / 2 + sy);
        ctx.scale(sim.camZoom, sim.camZoom);
        ctx.translate(-W / 2, -H / 2);
      }

      // 1. Atmospheric Sky Gradient (visual rarity atmosphere)
      const pal = SKY_PALETTES[Math.min(SKY_PALETTES.length - 1, rRank)];
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, pal[0]);
      sky.addColorStop(0.58, pal[1]);
      sky.addColorStop(1, pal[2]);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Distant atmospheric sun/horizon bloom
      const sunGrad = ctx.createRadialGradient(W * 0.82, H * 0.88, 10, W * 0.82, H * 0.88, W * 0.65);
      sunGrad.addColorStop(0, rRank >= 4 ? 'rgba(250, 204, 21, 0.35)' : rRank >= 3 ? 'rgba(192, 132, 252, 0.25)' : 'rgba(56, 189, 248, 0.2)');
      sunGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, W, H);

      // Stars
      for (const st of sim.stars) {
        const a = 0.2 + 0.45 * Math.sin(sim.t * 2 + st.tw);
        ctx.fillStyle = `rgba(241, 245, 249, ${a})`;
        ctx.beginPath();
        ctx.arc(st.x * W, st.y * H, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Far mountain silhouettes
      ctx.fillStyle = 'rgba(7, 13, 24, 0.35)';
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W + 40; x += 32) {
        const wx = x + sim.ridgeOffset1;
        const mh = H * 0.14 + Math.sin(wx * 0.011) * 18 + Math.cos(wx * 0.025) * 9;
        ctx.lineTo(x, H - mh);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      // Near mountain silhouettes
      ctx.fillStyle = 'rgba(7, 11, 20, 0.62)';
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W + 40; x += 28) {
        const wx = x + sim.ridgeOffset2;
        const mh = H * 0.075 + Math.sin(wx * 0.018 + 1.4) * 11 + Math.cos(wx * 0.04) * 5;
        ctx.lineTo(x, H - mh);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      // Soft layered clouds
      for (const cl of sim.clouds) {
        ctx.fillStyle = `rgba(226, 232, 240, ${cl.alpha})`;
        ctx.beginPath();
        ctx.roundRect(cl.x, cl.y, cl.w, cl.h, cl.h / 2);
        ctx.fill();
      }

      // 2. Visual-only Sweet Spot Sky Corridor (no clunky 0-100% bar needed!)
      if (!cur.ambientOnly && cur.phase !== 'finale') {
        const zTop = popToY(cur.zone.max, H);
        const zBot = popToY(cur.zone.min, H);
        const bY = popToY(cur.zone.bullseye, H);

        const bandGrad = ctx.createLinearGradient(0, zTop, 0, zBot);
        bandGrad.addColorStop(0, 'rgba(52, 211, 153, 0.04)');
        bandGrad.addColorStop(0.5, 'rgba(52, 211, 153, 0.14)');
        bandGrad.addColorStop(1, 'rgba(52, 211, 153, 0.04)');
        ctx.fillStyle = bandGrad;
        ctx.fillRect(0, zTop, W, Math.max(8, zBot - zTop));

        ctx.strokeStyle = 'rgba(52, 211, 153, 0.3)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, zTop);
        ctx.lineTo(W, zTop);
        ctx.moveTo(0, zBot);
        ctx.lineTo(W, zBot);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(250, 204, 21, 0.42)';
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(0, bY);
        ctx.lineTo(W, bY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Whisper-quiet altitude axis meaning on right edge
        ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(226, 232, 240, 0.34)';
        ctx.fillText('OBVIOUS', W - 12, Math.max(58, H * 0.17));
        ctx.fillText('OBSCURE', W - 12, H - Math.max(24, H * 0.08));
      }

      // 3. 3D Bridge during reveal
      if (!cur.ambientOnly && cur.phase === 'revealing' && sim.revealActive) {
        drawBridge3D(sim.bridgeX, cur.zone, H);
      }

      // 4. Sky Barrier during finale before shatter
      if (!cur.ambientOnly && cur.phase === 'finale' && sim.finaleActive && !sim.barrierShattered) {
        const bx = W * 0.64;
        const bGrad = ctx.createLinearGradient(bx - 22, 0, bx + 22, 0);
        bGrad.addColorStop(0, 'rgba(255,255,255,0)');
        bGrad.addColorStop(0.5, cur.rarityMeta.color + 'dd');
        bGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = bGrad;
        ctx.fillRect(bx - 22, 0, 44, H);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx, H);
        ctx.stroke();
      }

      // 5. Particles
      for (let i = sim.particles.length - 1; i >= 0; i--) {
        const p = sim.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.kind === 'debris') p.vy += 0.16;
        p.alpha -= p.decay;
        if (p.alpha <= 0) {
          sim.particles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        if (p.kind === 'streak') {
          ctx.fillRect(p.x, p.y, p.size, 1.5);
        } else if (p.kind === 'debris') {
          ctx.fillRect(p.x, p.y, p.size, p.size * 0.65);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 6. Shockwaves
      for (let i = sim.shockwaves.length - 1; i >= 0; i--) {
        const sw = sim.shockwaves[i];
        sw.r += (sw.maxR - sw.r) * 0.16 + 2.2;
        sw.alpha -= 0.036;
        if (sw.alpha <= 0 || sw.r >= sw.maxR) {
          sim.shockwaves.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, sw.alpha);
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = sw.lineWidth;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 7. 3D Plane
      drawPlane3D(
        sim.planeX,
        sim.planeY,
        sim.planePitch,
        cur.skinId,
        cur.skin,
        cur.rarityMeta.color,
        rRank,
        cur.rarityState.buffCharge,
        sim.t
      );

      // 8. 3D Parachute Supply Drop Crate during finale
      if (!cur.ambientOnly && cur.phase === 'finale' && sim.barrierShattered) {
        drawParachuteCrate3D(W * 0.5, sim.crateY, cur.rarityMeta);
      }

      // 9. Atmospheric screen flashes
      if (sim.goldFlash > 0) {
        ctx.fillStyle = `rgba(250, 204, 21, ${sim.goldFlash * 0.28})`;
        ctx.fillRect(0, 0, W, H);
      }
      if (sim.upgradeFlash > 0) {
        ctx.fillStyle = sim.upgradeColor + Math.round(sim.upgradeFlash * 38).toString(16).padStart(2, '0');
        ctx.fillRect(0, 0, W, H);
      }
      if (sim.redFlash > 0) {
        ctx.fillStyle = `rgba(244, 63, 94, ${sim.redFlash * 0.4})`;
        ctx.fillRect(0, 0, W, H);
      }

      // 10. Minimal Impact Callout (only flashes briefly on hit/pass)
      if (!cur.ambientOnly && sim.calloutAlpha > 0.02 && sim.calloutText) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, sim.calloutAlpha * 1.4);
        ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.letterSpacing = '1.5px';
        ctx.fillStyle = 'rgba(5, 8, 15, 0.7)';
        ctx.fillText(sim.calloutText, W / 2 + 1, H * 0.28 + 2);
        ctx.fillStyle = sim.calloutColor;
        ctx.fillText(sim.calloutText, W / 2, H * 0.28);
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
        aria-label="Plane flight scene"
      />
    </div>
  );
}
