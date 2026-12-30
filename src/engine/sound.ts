import type { Rarity } from './cosmetics';
import type { ScoreTier } from './scoring';

const MUTE_KEY = 'sweetspot_muted_v1';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // ignore
    }
    return this.muted;
  }

  private getCtx(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    if (!this.ctx) {
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.09,
    delay = 0,
    endFreq?: number
  ) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playTakeoff() {
    this.tone(180, 0.35, 'sawtooth', 0.04, 0, 520);
    this.tone(320, 0.22, 'triangle', 0.05, 0.08, 640);
  }

  playLockIn() {
    this.tone(420, 0.07, 'triangle', 0.07);
    this.tone(580, 0.09, 'triangle', 0.06, 0.045);
  }

  playError() {
    this.tone(180, 0.14, 'sawtooth', 0.05);
    this.tone(140, 0.16, 'sawtooth', 0.045, 0.07);
  }

  tick(_progress?: number) {
    this.playTick();
  }

  revealTier(tier: ScoreTier) {
    this.playTier(tier);
  }

  playTick() {
    this.tone(760, 0.035, 'sine', 0.035);
  }

  playRarityUp() {
    this.tone(523.25, 0.12, 'triangle', 0.08, 0);
    this.tone(659.25, 0.12, 'triangle', 0.08, 0.07);
    this.tone(783.99, 0.16, 'triangle', 0.09, 0.14);
    this.tone(1046.5, 0.28, 'sine', 0.1, 0.21);
  }

  playRarityDown() {
    this.tone(320, 0.14, 'sawtooth', 0.055, 0, 180);
    this.tone(200, 0.2, 'sawtooth', 0.05, 0.1, 95);
  }

  playTier(tier: ScoreTier) {
    if (tier === 'dead-center') {
      this.tone(523.25, 0.14, 'triangle', 0.09, 0);
      this.tone(659.25, 0.14, 'triangle', 0.09, 0.08);
      this.tone(783.99, 0.18, 'triangle', 0.09, 0.16);
      this.tone(1046.5, 0.34, 'sine', 0.11, 0.24);
    } else if (tier === 'in-zone') {
      this.tone(440, 0.12, 'triangle', 0.08, 0);
      this.tone(554.37, 0.14, 'triangle', 0.08, 0.08);
      this.tone(659.25, 0.24, 'sine', 0.09, 0.16);
    } else if (tier === 'close') {
      this.tone(392, 0.12, 'sawtooth', 0.045, 0, 290);
      this.tone(440, 0.16, 'triangle', 0.06, 0.09);
    } else if (tier === 'warm') {
      this.tone(310, 0.16, 'sawtooth', 0.055, 0, 180);
      this.tone(220, 0.2, 'triangle', 0.05, 0.1);
    } else {
      // Explosion / crash thud
      this.tone(140, 0.32, 'sawtooth', 0.08, 0, 48);
      this.tone(95, 0.38, 'square', 0.055, 0.03, 38);
    }
  }

  playBarrierBreak() {
    this.tone(240, 0.25, 'sawtooth', 0.06, 0, 720);
    this.tone(523.25, 0.2, 'triangle', 0.08, 0.2);
    this.tone(783.99, 0.28, 'sine', 0.09, 0.3);
    this.tone(1046.5, 0.36, 'sine', 0.1, 0.4);
  }

  playCratePulse(step: number) {
    const base = 260 + step * 110;
    this.tone(base, 0.1, 'triangle', 0.075, 0, base * 1.18);
  }

  playCrateReveal(rarity: Rarity) {
    if (rarity === 'legendary') {
      this.tone(523.25, 0.16, 'triangle', 0.09, 0);
      this.tone(659.25, 0.16, 'triangle', 0.09, 0.08);
      this.tone(783.99, 0.18, 'triangle', 0.09, 0.16);
      this.tone(1046.5, 0.24, 'sine', 0.11, 0.24);
      this.tone(1318.5, 0.42, 'sine', 0.11, 0.34);
    } else if (rarity === 'epic') {
      this.tone(440, 0.14, 'triangle', 0.085, 0);
      this.tone(554.37, 0.16, 'triangle', 0.085, 0.09);
      this.tone(659.25, 0.2, 'sine', 0.095, 0.18);
      this.tone(880, 0.34, 'sine', 0.1, 0.28);
    } else {
      this.tone(392, 0.12, 'triangle', 0.08, 0);
      this.tone(523.25, 0.16, 'triangle', 0.08, 0.09);
      this.tone(659.25, 0.24, 'sine', 0.09, 0.18);
    }
  }
}

export const sound = new SoundEngine();
