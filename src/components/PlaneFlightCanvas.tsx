import { useEffect, useRef, useState } from 'react';
import {
  RARITY_META,
  getCosmetic,
  type Rarity,
  type RunRarityState,
} from '../engine/cosmetics';
import type { RoundEvaluation, TargetZone } from '../engine/scoring';

export type FlightPhase = 'cruising' | 'revealing' | 'settled' | 'finale';

interface PlaneFlightCanvasProps {
  phase: FlightPhase;
  zone: TargetZone;
  targetPopularity: number | null;
  evaluation: RoundEvaluation | null;
  rarityState: RunRarityState;
  rarityBanner: string | null;
  skinId: string;
  contrailId: string;
  effectId: string;
  roundKey: string;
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
  kind: 'contrail' | 'spark' | 'smoke' | 'fire' | 'star' | 'debris';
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
}

// Map popularity 0..100 -> canvas Y (high popularity = upper sky, low = lower sky)
function popToY(pop: number, height: number): number {
  const padTop = 34;
  const padBot = 30;
  const clamped = Math.max(0, Math.min(100, pop));
  const usable = height - padTop - padBot;
  return padTop + ((100 - clamped) / 100) * usable;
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
  rarityBanner,
  skinId,
  contrailId,
  effectId,
  roundKey,
  onRevealComplete,
  onFinaleComplete,
}: PlaneFlightCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [livePop, setLivePop] = useState<number | null>(null);

  const skin = getCosmetic(skinId, 'planeSkin').planeSkin!;
  const contrail = getCosmetic(contrailId, 'contrail').contrail!;
  const effect = getCosmetic(effectId, 'effect').effect!;
  const rarityMeta = RARITY_META[rarityState.rarity];

  // Store mutable simulation state in a ref so the 60fps loop never resets unnecessarily
  const simRef = useRef({
    t: 0,
    planeX: 118,
    planeY: 115,
    planePitch: 0,
    speedMult: 1,
    shakeMag: 0,
    redFlash: 0,
    goldFlash: 0,
    hitstopMs: 0,
    takeoffProgress: 0,
    // Reveal sequence
    revealActive: false,
    revealElapsed: 0,
    impactTriggered: false,
    bridgeX: 600,
    startY: 115,
    targetY: 115,
    calloutText: '',
    calloutColor: '#34d399',
    calloutAlpha: 0,
    // Finale sequence
    finaleActive: false,
    finaleElapsed: 0,
    barrierShattered: false,
    crateY: -60,
    // World
    particles: [] as Particle[],
    shockwaves: [] as Shockwave[],
    clouds: [] as Cloud[],
    stars: [] as { x: number; y: number; r: number; tw: number }[],
    ridgeOffset: 0,
  });

  const callbacksRef = useRef({ onRevealComplete, onFinaleComplete });
  callbacksRef.current = { onRevealComplete, onFinaleComplete };

  const propsRef = useRef({
    phase,
    zone,
    targetPopularity,
    evaluation,
    rarityState,
    skin,
    contrail,
    effect,
    rarityMeta,
  });
  propsRef.current = {
    phase,
    zone,
    targetPopularity,
    evaluation,
    rarityState,
    skin,
    contrail,
    effect,
    rarityMeta,
  };

  // Reset takeoff / round state when round changes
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
    sim.takeoffProgress = 0;
    setLivePop(null);
  }, [roundKey]);

  // Trigger reveal or finale when phase transitions
  useEffect(() => {
    const sim = simRef.current;
    if (phase === 'revealing') {
      sim.revealActive = true;
      sim.revealElapsed = 0;
      sim.impactTriggered = false;
      sim.bridgeX = 560;
      sim.startY = sim.planeY;
      const pop = targetPopularity ?? 50;
      sim.targetY = popToY(pop, 224);
      sim.calloutAlpha = 0;
    } else if (phase === 'finale') {
      sim.finaleActive = true;
      sim.finaleElapsed = 0;
      sim.barrierShattered = false;
      sim.crateY = -70;
      sim.speedMult = 1.9;
      sim.calloutText = 'FINAL FLIGHT — BARRIER BREAK!';
      sim.calloutColor = RARITY_META[rarityState.rarity].color;
      sim.calloutAlpha = 1;
    }
  }, [phase, targetPopularity, rarityState.rarity]);

  // Main 60fps canvas loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 520;
    const H = 224;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const sim = simRef.current;
    if (sim.clouds.length === 0) {
      for (let i = 0; i < 9; i++) {
        sim.clouds.push({
          x: Math.random() * W,
          y: 22 + Math.random() * (H - 64),
          w: 44 + Math.random() * 68,
          h: 12 + Math.random() * 14,
          speed: 0.35 + Math.random() * 0.65,
          alpha: 0.06 + Math.random() * 0.09,
        });
      }
      for (let i = 0; i < 28; i++) {
        sim.stars.push({
          x: Math.random() * W,
          y: Math.random() * (H * 0.58),
          r: 0.7 + Math.random() * 1.2,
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
          decay: 0.016 + Math.random() * 0.022,
          color: colors[Math.floor(Math.random() * colors.length)],
          kind,
        });
      }
    };

    const drawPlane = (
      cx: number,
      cy: number,
      pitch: number,
      s: typeof skin,
      auraColor: string,
      rarityRank: number,
      buffCharge: number,
      t: number
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(pitch);

      // Rarity aura glow around the plane
      if (rarityRank >= 1 || buffCharge > 0) {
        const pulse = 1 + Math.sin(t * 5.2) * 0.1;
        const auraR = (28 + rarityRank * 6) * pulse;
        const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, auraR);
        const col = rarityRank >= 1 ? auraColor : '#34d399';
        const alphaHex = rarityRank === 0 ? '30' : rarityRank === 1 ? '44' : rarityRank === 2 ? '58' : '72';
        grad.addColorStop(0, col + alphaHex);
        grad.addColorStop(1, col + '00');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, auraR, 0, Math.PI * 2);
        ctx.fill();

        // Crisp energy ring for Rare / Epic / Legendary
        if (rarityRank >= 2) {
          ctx.strokeStyle = col;
          ctx.globalAlpha = 0.35 + Math.sin(t * 6) * 0.15;
          ctx.lineWidth = rarityRank >= 4 ? 2.2 : 1.4;
          ctx.beginPath();
          ctx.ellipse(0, 0, 29 + rarityRank * 2, 13 + rarityRank, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }

      // Afterburner flame
      const flameLen = (11 + Math.sin(t * 38) * 3.5) * sim.speedMult;
      const flameGrad = ctx.createLinearGradient(-18 - flameLen, 0, -16, 0);
      flameGrad.addColorStop(0, 'rgba(255,255,255,0)');
      flameGrad.addColorStop(0.5, s.engineGlow);
      flameGrad.addColorStop(1, '#ffffff');
      ctx.fillStyle = flameGrad;
      ctx.beginPath();
      ctx.moveTo(-16, -3.5);
      ctx.lineTo(-18 - flameLen, 0);
      ctx.lineTo(-16, 3.5);
      ctx.closePath();
      ctx.fill();

      // Tail fin
      ctx.fillStyle = s.wingColor;
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(-23, -10);
      ctx.lineTo(-12, -8);
      ctx.lineTo(-8, 0);
      ctx.closePath();
      ctx.fill();

      // Lower tail stabilizer
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(-21, 7);
      ctx.lineTo(-12, 6);
      ctx.lineTo(-8, 0);
      ctx.closePath();
      ctx.fill();

      // Main wings (varied by skin shape)
      ctx.fillStyle = s.wingColor;
      if (s.shape === 'delta' || s.shape === 'phantom' || s.shape === 'void') {
        ctx.beginPath();
        ctx.moveTo(-10, -2);
        ctx.lineTo(-18, -18);
        ctx.lineTo(10, -3);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(-10, 2);
        ctx.lineTo(-18, 18);
        ctx.lineTo(10, 3);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(-5, -2);
        ctx.lineTo(-12, -16);
        ctx.lineTo(3, -14);
        ctx.lineTo(8, -2);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(-5, 2);
        ctx.lineTo(-12, 16);
        ctx.lineTo(3, 14);
        ctx.lineTo(8, 2);
        ctx.closePath();
        ctx.fill();
      }

      // Fuselage
      ctx.fillStyle = s.bodyColor;
      ctx.strokeStyle = s.accentColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-18, -4.5);
      ctx.lineTo(13, -5);
      ctx.quadraticCurveTo(25, -4, 29, 0);
      ctx.quadraticCurveTo(25, 4, 13, 5);
      ctx.lineTo(-18, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Racing stripe
      ctx.strokeStyle = s.accentColor;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(17, 0);
      ctx.stroke();

      // Cockpit glass
      ctx.fillStyle = s.cockpitColor;
      ctx.beginPath();
      ctx.ellipse(10, -1.5, 6.2, 2.3, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const drawBridge = (bx: number, z: TargetZone) => {
      const gapTop = popToY(z.max, H);
      const gapBot = popToY(z.min, H);
      const bullY = popToY(z.bullseye, H);
      const pillarW = 28;

      // Top girder / bridge tower
      const topGrad = ctx.createLinearGradient(bx - pillarW / 2, 0, bx + pillarW / 2, 0);
      topGrad.addColorStop(0, '#1e293b');
      topGrad.addColorStop(0.5, '#334155');
      topGrad.addColorStop(1, '#0f172a');

      ctx.fillStyle = topGrad;
      ctx.fillRect(bx - pillarW / 2, 0, pillarW, Math.max(0, gapTop));
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(bx - pillarW / 2, 0, pillarW, Math.max(0, gapTop));

      // Diagonal bridge trusses on top pillar
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.beginPath();
      for (let y = 8; y < gapTop - 8; y += 16) {
        ctx.moveTo(bx - pillarW / 2 + 3, y);
        ctx.lineTo(bx + pillarW / 2 - 3, y + 12);
        ctx.moveTo(bx + pillarW / 2 - 3, y);
        ctx.lineTo(bx - pillarW / 2 + 3, y + 12);
      }
      ctx.stroke();

      // Bottom girder / bridge tower
      ctx.fillStyle = topGrad;
      ctx.fillRect(bx - pillarW / 2, gapBot, pillarW, Math.max(0, H - gapBot));
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.strokeRect(bx - pillarW / 2, gapBot, pillarW, Math.max(0, H - gapBot));

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.beginPath();
      for (let y = gapBot + 8; y < H - 8; y += 16) {
        ctx.moveTo(bx - pillarW / 2 + 3, y);
        ctx.lineTo(bx + pillarW / 2 - 3, y + 12);
        ctx.moveTo(bx + pillarW / 2 - 3, y);
        ctx.lineTo(bx - pillarW / 2 + 3, y + 12);
      }
      ctx.stroke();

      // Glowing Sweet Spot Gate opening!
      const gateGrad = ctx.createLinearGradient(bx - 16, gapTop, bx + 16, gapTop);
      gateGrad.addColorStop(0, 'rgba(16, 185, 129, 0.05)');
      gateGrad.addColorStop(0.5, 'rgba(16, 185, 129, 0.26)');
      gateGrad.addColorStop(1, 'rgba(16, 185, 129, 0.05)');
      ctx.fillStyle = gateGrad;
      ctx.fillRect(bx - 16, gapTop, 32, Math.max(6, gapBot - gapTop));

      // Glowing gate edge bumpers
      ctx.fillStyle = '#34d399';
      ctx.fillRect(bx - pillarW / 2 - 2, gapTop - 3, pillarW + 4, 4);
      ctx.fillRect(bx - pillarW / 2 - 2, gapBot - 1, pillarW + 4, 4);

      // Golden Bullseye laser line inside gap
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(bx - 22, bullY);
      ctx.lineTo(bx + 22, bullY);
      ctx.stroke();
      ctx.setLineDash([]);
    };

    const drawParachuteCrate = (cx: number, cy: number, rMeta: typeof rarityMeta) => {
      ctx.save();
      ctx.translate(cx, cy);

      // Parachute canopy
      ctx.fillStyle = rMeta.color;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(0, -34, 28, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;

      // Parachute cords
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.65)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-24, -34);
      ctx.lineTo(-10, -8);
      ctx.moveTo(0, -34);
      ctx.lineTo(0, -8);
      ctx.moveTo(24, -34);
      ctx.lineTo(10, -8);
      ctx.stroke();

      // Crate glow
      const glow = ctx.createRadialGradient(0, 4, 4, 0, 4, 34);
      glow.addColorStop(0, rMeta.color + '88');
      glow.addColorStop(1, rMeta.color + '00');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 4, 34, 0, Math.PI * 2);
      ctx.fill();

      // Crate body
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = rMeta.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-16, -8, 32, 26, 5);
      ctx.fill();
      ctx.stroke();

      // Crate bands + emblem
      ctx.strokeStyle = rMeta.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-16, 5);
      ctx.lineTo(16, 5);
      ctx.moveTo(0, -8);
      ctx.lineTo(0, 18);
      ctx.stroke();

      ctx.fillStyle = rMeta.color;
      ctx.beginPath();
      ctx.arc(0, 5, 4, 0, Math.PI * 2);
      ctx.fill();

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
      const rRank = cur.rarityMeta.rank;

      // Update world movement
      sim.ridgeOffset = (sim.ridgeOffset + dt * 42 * sim.speedMult) % W;
      for (const cl of sim.clouds) {
        cl.x -= cl.speed * sim.speedMult * (dt * 60);
        if (cl.x + cl.w < -10) {
          cl.x = W + 20;
          cl.y = 20 + Math.random() * (H - 64);
        }
      }

      // Plane motion by phase
      if (cur.phase === 'cruising' || cur.phase === 'settled') {
        sim.takeoffProgress = Math.min(1, sim.takeoffProgress + dt * 1.8);
        const easeTakeoff = 1 - Math.pow(1 - sim.takeoffProgress, 3);
        const cruiseY =
          cur.phase === 'settled' && cur.targetPopularity !== null
            ? popToY(cur.targetPopularity, H)
            : popToY(cur.zone.bullseye, H) + Math.sin(sim.t * 2.2) * 8;
        const targetY = H + 20 + (cruiseY - (H + 20)) * easeTakeoff;
        const dy = targetY - sim.planeY;
        sim.planeY += dy * Math.min(1, dt * 6);
        sim.planeX += (124 - sim.planeX) * Math.min(1, dt * 5);
        sim.planePitch = clamp(dy * 0.018, -0.35, 0.35);
        sim.speedMult += (1 - sim.speedMult) * Math.min(1, dt * 3);
      } else if (cur.phase === 'revealing' && sim.revealActive) {
        sim.revealElapsed += dt;
        const duration = 1.65;
        const approachDur = 0.85;
        const progress = Math.min(1, sim.revealElapsed / duration);

        // Bridge sweeps from right (560) across planeX (124) to left (-60)
        sim.bridgeX = 540 - (sim.revealElapsed / approachDur) * (540 - 124);

        // Smoothly steer plane to target altitude before hitting the bridge
        const steerT = clamp(sim.revealElapsed / (approachDur * 0.88), 0, 1);
        const eased = 1 - Math.pow(1 - steerT, 3);
        const prevY = sim.planeY;
        sim.planeY = sim.startY + (sim.targetY - sim.startY) * eased;
        sim.planePitch = clamp((sim.planeY - prevY) * 0.14, -0.45, 0.45);

        // Live altitude ticker
        const popStart = 50;
        const popEnd = cur.targetPopularity ?? 0;
        setLivePop(Math.round((popStart + (popEnd - popStart) * eased) * 10) / 10);

        // Trigger impact / clean pass right when bridge reaches plane!
        if (!sim.impactTriggered && sim.bridgeX <= sim.planeX + 10) {
          sim.impactTriggered = true;
          const tier = cur.evaluation?.tier ?? 'way-off';

          if (tier === 'dead-center') {
            sim.hitstopMs = 80;
            sim.goldFlash = 0.55;
            sim.speedMult = 1.85;
            sim.shakeMag = 5;
            sim.calloutText = 'DEAD CENTER! ✦';
            sim.calloutColor = '#facc15';
            sim.calloutAlpha = 1;
            sim.shockwaves.push(
              { x: sim.planeX + 10, y: sim.planeY, r: 8, maxR: 130, alpha: 0.95, color: '#facc15', lineWidth: 3.5 },
              { x: sim.planeX + 10, y: sim.planeY, r: 4, maxR: 92, alpha: 0.85, color: cur.effect.ringColor, lineWidth: 2.4 }
            );
            spawnBurst(sim.planeX + 12, sim.planeY, 44, ['#facc15', '#fef08a', ...cur.effect.particleColors], 'star', [1.8, 6.2], [2, 4.5]);
          } else if (tier === 'in-zone') {
            sim.speedMult = 1.45;
            sim.shakeMag = 2;
            sim.calloutText = 'SWEET SPOT THREADED!';
            sim.calloutColor = '#34d399';
            sim.calloutAlpha = 1;
            sim.shockwaves.push({
              x: sim.planeX + 10,
              y: sim.planeY,
              r: 6,
              maxR: 95,
              alpha: 0.88,
              color: cur.effect.ringColor,
              lineWidth: 2.6,
            });
            spawnBurst(sim.planeX + 10, sim.planeY, 26, ['#34d399', ...cur.effect.particleColors], 'star', [1.2, 4.6], [1.8, 3.8]);
          } else if (tier === 'close') {
            sim.shakeMag = 6.5;
            sim.speedMult = 0.82;
            sim.planePitch = (sim.planeY < popToY(cur.zone.bullseye, H) ? 1 : -1) * 0.38;
            sim.calloutText = 'CLIPPED THE BRIDGE!';
            sim.calloutColor = '#f59e0b';
            sim.calloutAlpha = 1;
            spawnBurst(sim.planeX + 16, sim.planeY, 22, ['#fbbf24', '#f97316', '#ffffff'], 'spark', [1.5, 5.2], [1.5, 3]);
            spawnBurst(sim.planeX + 4, sim.planeY, 8, ['#94a3b8', '#64748b'], 'smoke', [0.4, 1.5], [4, 8]);
          } else if (tier === 'warm') {
            sim.shakeMag = 10;
            sim.speedMult = 0.58;
            sim.redFlash = 0.25;
            sim.planePitch = 0.42;
            sim.calloutText = 'STRUCK GIRDER — SLOWED!';
            sim.calloutColor = '#fb923c';
            sim.calloutAlpha = 1;
            spawnBurst(sim.planeX + 16, sim.planeY, 28, ['#fb923c', '#f43f5e', '#facc15'], 'spark', [1.8, 5.5], [1.8, 3.5]);
            spawnBurst(sim.planeX, sim.planeY, 14, ['#64748b', '#475569'], 'smoke', [0.5, 1.8], [5, 10]);
          } else {
            // Way off or timeout — dramatic crash/explosion!
            sim.shakeMag = 16;
            sim.speedMult = 0.38;
            sim.redFlash = 0.52;
            sim.planePitch = 0.58;
            sim.calloutText = tier === 'timeout' ? 'ENGINE STALLED!' : 'DIRECT IMPACT!';
            sim.calloutColor = '#f43f5e';
            sim.calloutAlpha = 1;
            sim.shockwaves.push({
              x: sim.planeX + 12,
              y: sim.planeY,
              r: 6,
              maxR: 90,
              alpha: 0.9,
              color: '#f43f5e',
              lineWidth: 3.5,
            });
            spawnBurst(sim.planeX + 12, sim.planeY, 34, ['#f43f5e', '#fb923c', '#facc15', '#ffffff'], 'fire', [1.4, 5.8], [3, 8]);
            spawnBurst(sim.planeX + 10, sim.planeY, 18, ['#475569', '#1e293b', '#94a3b8'], 'debris', [2, 6.2], [2, 4.5]);
          }
        }

        if (progress >= 1) {
          sim.revealActive = false;
          setLivePop(cur.targetPopularity);
          callbacksRef.current.onRevealComplete?.();
        }
      } else if (cur.phase === 'finale' && sim.finaleActive) {
        sim.finaleElapsed += dt;
        const barrierX = 345;
        if (!sim.barrierShattered) {
          sim.planeX += dt * 280;
          sim.planeY += (H * 0.48 - sim.planeY) * Math.min(1, dt * 6);
          sim.planePitch = -0.08;
          if (sim.planeX >= barrierX - 18) {
            sim.barrierShattered = true;
            sim.shakeMag = 12;
            sim.goldFlash = 0.5;
            sim.shockwaves.push(
              { x: barrierX, y: sim.planeY, r: 10, maxR: 170, alpha: 1, color: cur.rarityMeta.color, lineWidth: 4 },
              { x: barrierX, y: sim.planeY, r: 6, maxR: 115, alpha: 0.9, color: '#ffffff', lineWidth: 2.5 }
            );
            spawnBurst(barrierX, sim.planeY, 58, [cur.rarityMeta.color, '#ffffff', ...cur.effect.particleColors], 'star', [2, 7.2], [2.2, 5.5]);
            sim.calloutText = `${cur.rarityMeta.crateName.toUpperCase()} INBOUND!`;
            sim.calloutColor = cur.rarityMeta.color;
            sim.calloutAlpha = 1;
          }
        } else {
          sim.planeX += dt * 340;
          sim.crateY = Math.min(H * 0.54, sim.crateY + dt * 155);
        }

        if (sim.finaleElapsed >= 2.35) {
          sim.finaleActive = false;
          callbacksRef.current.onFinaleComplete?.();
        }
      }

      // Spawn continuous contrail + damage smoke
      if (sim.planeX > -20 && sim.planeX < W + 40) {
        sim.particles.push({
          x: sim.planeX - 18,
          y: sim.planeY + (Math.random() - 0.5) * 3,
          vx: -2.2 * sim.speedMult - Math.random() * 0.8,
          vy: (Math.random() - 0.5) * 0.35,
          size: cur.contrail.style === 'sparkle' ? 2.4 + Math.random() * 2.2 : 2.6 + Math.random() * 2.4,
          alpha: 0.82,
          decay: 0.026,
          color: Math.random() > 0.3 ? cur.contrail.primary : cur.contrail.secondary,
          kind: cur.contrail.style === 'sparkle' ? 'star' : 'contrail',
        });

        // Damage smoke if plane took hits
        if (cur.rarityState.damageLevel >= 2 && Math.random() < 0.32) {
          sim.particles.push({
            x: sim.planeX - 12,
            y: sim.planeY + 2,
            vx: -1.4 - Math.random(),
            vy: -0.4 - Math.random() * 0.6,
            size: 4 + Math.random() * 4,
            alpha: 0.45,
            decay: 0.018,
            color: '#64748b',
            kind: 'smoke',
          });
        }
      }

      // Decay effects
      sim.shakeMag *= Math.pow(0.06, dt);
      if (sim.shakeMag < 0.2) sim.shakeMag = 0;
      sim.redFlash = Math.max(0, sim.redFlash - dt * 1.4);
      sim.goldFlash = Math.max(0, sim.goldFlash - dt * 1.5);
      sim.calloutAlpha = Math.max(0, sim.calloutAlpha - dt * 0.45);

      // ===== RENDER =====
      ctx.save();
      if (sim.shakeMag > 0) {
        const sx = (Math.random() - 0.5) * sim.shakeMag;
        const sy = (Math.random() - 0.5) * sim.shakeMag;
        ctx.translate(sx, sy);
      }

      // Sky gradient subtly tinted by current rarity
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#070b14');
      sky.addColorStop(0.55, '#0f172a');
      sky.addColorStop(1, rRank >= 4 ? '#2c2210' : rRank === 3 ? '#1e1336' : rRank === 2 ? '#0c2238' : rRank === 1 ? '#0a241f' : '#131c31');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Twinkling stars
      for (const st of sim.stars) {
        const a = 0.25 + 0.4 * Math.sin(sim.t * 2.2 + st.tw);
        ctx.fillStyle = `rgba(226, 232, 240, ${a})`;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle horizon silhouette ridge
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W + 40; x += 40) {
        const wx = x + sim.ridgeOffset;
        const h = 16 + Math.sin(wx * 0.015) * 9 + Math.cos(wx * 0.032) * 5;
        ctx.lineTo(x, H - h);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      // Parallax clouds
      for (const cl of sim.clouds) {
        ctx.fillStyle = `rgba(203, 213, 225, ${cl.alpha})`;
        ctx.beginPath();
        ctx.roundRect(cl.x, cl.y, cl.w, cl.h, cl.h / 2);
        ctx.fill();
      }

      // Subtle target corridor band across the sky so the player always feels the altitude target
      if (cur.phase !== 'finale') {
        const zTop = popToY(cur.zone.max, H);
        const zBot = popToY(cur.zone.min, H);
        const bY = popToY(cur.zone.bullseye, H);

        ctx.fillStyle = 'rgba(16, 185, 129, 0.09)';
        ctx.fillRect(0, zTop, W, Math.max(6, zBot - zTop));

        ctx.strokeStyle = 'rgba(52, 211, 153, 0.25)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, zTop);
        ctx.lineTo(W, zTop);
        ctx.moveTo(0, zBot);
        ctx.lineTo(W, zBot);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(0, bY);
        ctx.lineTo(W, bY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Right-edge altitude ruler (25 / 50 / 75)
        ctx.font = '700 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(148, 163, 184, 0.5)';
        for (const tickVal of [75, 50, 25]) {
          const ty = popToY(tickVal, H);
          ctx.fillText(`${tickVal}%`, W - 6, ty + 3);
        }
      }

      // Draw Sky Bridge during reveal
      if (cur.phase === 'revealing' && sim.revealActive) {
        drawBridge(sim.bridgeX, cur.zone);
      }

      // Draw Cloud/Sky Barrier Wall during finale before shatter
      if (cur.phase === 'finale' && sim.finaleActive && !sim.barrierShattered) {
        const bx = 345;
        const bGrad = ctx.createLinearGradient(bx - 16, 0, bx + 16, 0);
        bGrad.addColorStop(0, 'rgba(255,255,255,0.05)');
        bGrad.addColorStop(0.5, cur.rarityMeta.color + 'cc');
        bGrad.addColorStop(1, 'rgba(255,255,255,0.05)');
        ctx.fillStyle = bGrad;
        ctx.fillRect(bx - 14, 0, 28, H);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx, H);
        ctx.stroke();
      }

      // Update & draw particles
      for (let i = sim.particles.length - 1; i >= 0; i--) {
        const p = sim.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.kind === 'debris') p.vy += 0.14;
        p.alpha -= p.decay;
        if (p.alpha <= 0) {
          sim.particles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        if (p.kind === 'star') {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.7, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'debris') {
          ctx.fillRect(p.x, p.y, p.size, p.size * 0.65);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Update & draw shockwaves
      for (let i = sim.shockwaves.length - 1; i >= 0; i--) {
        const sw = sim.shockwaves[i];
        sw.r += (sw.maxR - sw.r) * 0.18 + 2;
        sw.alpha -= 0.04;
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

      // Draw plane
      drawPlane(
        sim.planeX,
        sim.planeY,
        sim.planePitch,
        cur.skin,
        cur.rarityMeta.color,
        rRank,
        cur.rarityState.buffCharge,
        sim.t
      );

      // Draw parachuting Supply Drop crate during finale after barrier shatter
      if (cur.phase === 'finale' && sim.barrierShattered) {
        drawParachuteCrate(W * 0.5, sim.crateY, cur.rarityMeta);
      }

      // Impact flashes
      if (sim.goldFlash > 0) {
        ctx.fillStyle = `rgba(250, 204, 21, ${sim.goldFlash * 0.3})`;
        ctx.fillRect(0, 0, W, H);
      }
      if (sim.redFlash > 0) {
        ctx.fillStyle = `rgba(244, 63, 94, ${sim.redFlash * 0.42})`;
        ctx.fillRect(0, 0, W, H);
      }

      // Center impact callout
      if (sim.calloutAlpha > 0.02 && sim.calloutText) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, sim.calloutAlpha * 1.4);
        ctx.font = '800 15px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#070b14';
        ctx.fillText(sim.calloutText, W / 2 + 1, 32 + 1);
        ctx.fillStyle = sim.calloutColor;
        ctx.fillText(sim.calloutText, W / 2, 32);
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const displayPop =
    phase === 'revealing'
      ? livePop
      : phase === 'settled'
        ? targetPopularity
        : null;

  const pinColor =
    evaluation?.tier === 'dead-center'
      ? '#facc15'
      : evaluation?.tier === 'in-zone'
        ? '#34d399'
        : evaluation?.tier === 'close'
          ? '#f59e0b'
          : evaluation?.tier === 'warm'
            ? '#fb923c'
            : '#f43f5e';

  return (
    <div className="flight-stage">
      {/* Top Flight HUD */}
      <div className="flight-hud-bar">
        <div
          className="flight-rarity-chip"
          style={{
            color: rarityMeta.color,
            borderColor: rarityMeta.border,
            background: rarityMeta.bg,
          }}
        >
          <span className="flight-rarity-dot" style={{ background: rarityMeta.color }} />
          <span>{rarityMeta.label} Plane</span>
          <span className="buff-pips" title="2 subtle buffs upgrade plane rarity">
            <span className={`buff-pip ${rarityState.buffCharge >= 1 ? 'on' : ''}`} />
            <span className={`buff-pip ${rarityState.buffCharge >= 2 ? 'on' : ''}`} />
          </span>
        </div>

        <div className="flight-alt-readout">
          {displayPop !== null ? (
            <span style={{ color: pinColor }}>
              {displayPop.toFixed(1)}%
            </span>
          ) : (
            <span>
              ZONE {zone.min}–{zone.max}%
            </span>
          )}
        </div>
      </div>

      {/* 60fps Plane Flight Canvas */}
      <div className="flight-canvas-wrap">
        <canvas
          ref={canvasRef}
          className="flight-canvas"
          aria-label="Plane flight sweet spot visualizer"
        />
        {rarityBanner && phase === 'settled' && (
          <div
            className="rarity-toast"
            style={{
              color: rarityMeta.color,
              borderColor: rarityMeta.border,
              background: 'rgba(11, 15, 23, 0.88)',
            }}
          >
            {rarityBanner}
          </div>
        )}
      </div>

      {/* Precision Popularity Gauge Bar (0 / 25 / 50 / 75 / 100) */}
      <div className="mini-gauge">
        <div className="mini-gauge-track">
          <div
            className="mini-gauge-zone"
            style={{
              left: `${zone.min}%`,
              width: `${zone.max - zone.min}%`,
            }}
          />
          <div
            className="mini-gauge-bullseye"
            style={{ left: `${zone.bullseye}%` }}
          />
          {displayPop !== null && (
            <div
              className="mini-gauge-pin"
              style={{
                left: `${Math.max(1, Math.min(99, displayPop))}%`,
                background: pinColor,
                boxShadow: `0 0 10px ${pinColor}`,
              }}
            />
          )}
        </div>
        <div className="mini-gauge-ticks">
          <span>0%</span>
          <span>25%</span>
          <span>50%</span>
          <span>75%</span>
          <span>100%</span>
        </div>
      </div>
    </div>
  );
}
