import type { Rarity } from './cosmetics';
import type { ScoreTier } from './scoring';

const MUTE_KEY = 'sweetspot_muted_v1';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted: boolean = false;

  // Continuous cruise engine nodes
  private cruiseActive = false;
  private cruiseGain: GainNode | null = null;
  private cruiseFilter: BiquadFilterNode | null = null;
  private cruiseOsc: OscillatorNode | null = null;
  private cruiseNoise: AudioBufferSourceNode | null = null;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }

    if (typeof window !== 'undefined') {
      const unlock = () => {
        this.ensureCtx();
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
        window.removeEventListener('touchstart', unlock);
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
      window.addEventListener('touchstart', unlock, { passive: true });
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
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.04);
    }
    if (this.muted) {
      this.stopCruise();
    }
    return this.muted;
  }

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    if (!this.ctx) {
      this.ctx = new AC();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      const master = this.ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.85;
      master.connect(comp);
      comp.connect(this.ctx.destination);
      this.master = master;

      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getReady(): { ctx: AudioContext; out: AudioNode } | null {
    if (this.muted) return null;
    const ctx = this.ensureCtx();
    if (!ctx || !this.master) return null;
    return { ctx, out: this.master };
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.1,
    delay = 0,
    endFreq?: number
  ) {
    const r = this.getReady();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + Math.min(0.018, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  private noise(
    duration: number,
    filterType: BiquadFilterType,
    startFreq: number,
    endFreq: number,
    volume = 0.08,
    delay = 0,
    q = 1.2
  ) {
    const r = this.getReady();
    if (!r || !this.noiseBuffer) return;
    const { ctx, out } = r;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(40, startFreq), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + Math.min(0.03, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(now);
    src.stop(now + duration + 0.03);
  }

  // ===== CONTINUOUS CRUISE ENGINE HUM =====
  startCruise() {
    if (this.cruiseActive || this.muted) return;
    const r = this.getReady();
    if (!r || !this.noiseBuffer) return;
    const { ctx, out } = r;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.028, ctx.currentTime + 0.5);
    gain.connect(out);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 240;
    filter.Q.value = 1.3;
    filter.connect(gain);

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.noiseBuffer;
    noiseSrc.loop = true;
    noiseSrc.connect(filter);
    noiseSrc.start();

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 72;
    const oscGain = ctx.createGain();
    oscGain.gain.value = 0.3;
    osc.connect(oscGain);
    oscGain.connect(filter);
    osc.start();

    this.cruiseActive = true;
    this.cruiseGain = gain;
    this.cruiseFilter = filter;
    this.cruiseOsc = osc;
    this.cruiseNoise = noiseSrc;
  }

  setCruiseThrottle(mult: number) {
    if (!this.cruiseActive || !this.ctx || !this.cruiseFilter || !this.cruiseOsc) return;
    const clamped = Math.max(0.25, Math.min(2.2, mult));
    const now = this.ctx.currentTime;
    this.cruiseFilter.frequency.setTargetAtTime(160 + clamped * 165, now, 0.14);
    this.cruiseOsc.frequency.setTargetAtTime(52 + clamped * 28, now, 0.14);
  }

  stopCruise() {
    if (!this.cruiseActive) return;
    this.cruiseActive = false;
    const ctx = this.ctx;
    const gain = this.cruiseGain;
    const osc = this.cruiseOsc;
    const noiseSrc = this.cruiseNoise;
    this.cruiseGain = null;
    this.cruiseFilter = null;
    this.cruiseOsc = null;
    this.cruiseNoise = null;
    if (ctx && gain) {
      try {
        gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
        window.setTimeout(() => {
          try { osc?.stop(); } catch {}
          try { noiseSrc?.stop(); } catch {}
        }, 280);
      } catch {
        // ignore
      }
    }
  }

  // ===== FLIGHT, LANDING, ROLL & SPLASH SFX =====
  playUiTap() {
    this.tone(520, 0.04, 'sine', 0.04, 0, 600);
  }

  playEquip() {
    this.tone(420, 0.05, 'triangle', 0.06, 0, 560);
    this.tone(720, 0.09, 'sine', 0.06, 0.04, 880);
  }

  playPurchase() {
    this.tone(660, 0.09, 'triangle', 0.08, 0);
    this.tone(990, 0.16, 'sine', 0.09, 0.075);
  }

  playTakeoff() {
    this.noise(0.6, 'bandpass', 220, 1250, 0.075, 0, 1.4);
    this.tone(140, 0.5, 'sawtooth', 0.03, 0, 420);
    this.tone(240, 0.36, 'triangle', 0.045, 0.08, 520);
  }

  playLockIn() {
    // Immediate tactile commit click + turbine spool-down cue
    this.tone(360, 0.06, 'triangle', 0.08, 0, 520);
    this.noise(0.28, 'bandpass', 900, 380, 0.05, 0.02, 1.5);
  }

  playTouchdown() {
    // Satisfying rubber-on-deck thump + brief tire chirp
    this.tone(115, 0.14, 'sine', 0.13, 0, 44);
    this.noise(0.14, 'bandpass', 1800, 700, 0.075, 0, 2.2);
  }

  playRollDecel(durationSec = 1.2) {
    // Gentle suspenseful deck roll slowing down
    this.noise(durationSec, 'lowpass', 520, 140, 0.04, 0, 1.4);
  }

  playEdgeTeeter() {
    // Tense metallic creak / balance wobble on the lip!
    this.tone(210, 0.18, 'triangle', 0.055, 0, 185);
    this.tone(240, 0.16, 'triangle', 0.05, 0.18, 195);
  }

  playWaterSplash(big = true) {
    // Rich ocean splash: low plunge thump + foaming wide-band spray + bubbling wash
    this.tone(big ? 110 : 135, 0.28, 'sine', big ? 0.15 : 0.11, 0, 34);
    this.noise(big ? 0.78 : 0.55, 'bandpass', big ? 1600 : 1300, 220, big ? 0.15 : 0.1, 0.01, 0.8);
    this.noise(big ? 0.65 : 0.42, 'highpass', 2400, 900, big ? 0.08 : 0.055, 0.04, 0.9);
  }

  playError() {
    this.tone(190, 0.12, 'sawtooth', 0.05, 0, 150);
    this.tone(145, 0.14, 'sawtooth', 0.045, 0.06, 110);
  }

  playTick() {
    this.tone(780, 0.032, 'sine', 0.032);
  }

  tick(_progress?: number) {
    this.playTick();
  }

  revealTier(tier: ScoreTier) {
    this.playTier(tier);
  }

  playRarityUp() {
    this.tone(523.25, 0.15, 'triangle', 0.085, 0);
    this.tone(659.25, 0.15, 'triangle', 0.085, 0.075);
    this.tone(783.99, 0.2, 'triangle', 0.09, 0.15);
    this.tone(1046.5, 0.38, 'sine', 0.11, 0.22);
    this.noise(0.3, 'highpass', 2400, 5600, 0.03, 0.18, 0.8);
  }

  playRarityDown() {
    this.tone(290, 0.16, 'triangle', 0.06, 0, 170);
    this.tone(185, 0.24, 'triangle', 0.055, 0.1, 95);
  }

  playTier(tier: ScoreTier) {
    if (tier === 'dead-center') {
      // Ghost of Tsushima parry snap + warm golden major-9th chime
      this.tone(105, 0.18, 'sine', 0.15, 0, 46);
      this.noise(0.18, 'highpass', 2600, 5400, 0.065, 0, 1.0);
      this.tone(523.25, 0.22, 'triangle', 0.09, 0.02);
      this.tone(659.25, 0.24, 'triangle', 0.09, 0.085);
      this.tone(783.99, 0.28, 'sine', 0.095, 0.15);
      this.tone(1174.66, 0.48, 'sine', 0.105, 0.22);
    } else if (tier === 'in-zone') {
      this.tone(440, 0.16, 'triangle', 0.08, 0);
      this.tone(554.37, 0.18, 'triangle', 0.08, 0.08);
      this.tone(659.25, 0.32, 'sine', 0.09, 0.16);
    } else if (tier === 'close') {
      // Relief chime after barely holding on the edge!
      this.tone(392, 0.14, 'triangle', 0.07, 0);
      this.tone(493.88, 0.24, 'sine', 0.075, 0.09);
    } else if (tier === 'warm') {
      this.playWaterSplash(false);
    } else {
      this.playWaterSplash(true);
    }
  }

  playBarrierBreak() {
    this.noise(0.55, 'bandpass', 260, 2200, 0.09, 0, 1.2);
    this.tone(200, 0.36, 'sawtooth', 0.045, 0, 620);
    this.tone(115, 0.28, 'sine', 0.14, 0.28, 40);
    this.noise(0.4, 'highpass', 2400, 5800, 0.075, 0.28, 0.8);
    this.tone(523.25, 0.24, 'triangle', 0.085, 0.3);
    this.tone(783.99, 0.3, 'sine', 0.095, 0.39);
    this.tone(1046.5, 0.46, 'sine', 0.105, 0.48);
  }

  playCrateDrop() {
    this.noise(0.45, 'bandpass', 650, 210, 0.055, 0, 1.4);
    this.tone(130, 0.16, 'sine', 0.085, 0.34, 58);
  }

  playCratePulse(step: number) {
    const base = 250 + step * 110;
    this.tone(base, 0.13, 'triangle', 0.075, 0, base * 1.18);
    this.noise(0.09, 'bandpass', 1100 + step * 380, 1700 + step * 380, 0.032, 0, 2.0);
  }

  playCrateReveal(rarity: Rarity) {
    this.tone(108, 0.2, 'sine', 0.13, 0, 46);
    this.noise(0.26, 'highpass', 2200, 5600, 0.055, 0, 0.9);
    if (rarity === 'legendary') {
      this.tone(523.25, 0.22, 'triangle', 0.095, 0.02);
      this.tone(659.25, 0.22, 'triangle', 0.095, 0.1);
      this.tone(783.99, 0.26, 'triangle', 0.1, 0.18);
      this.tone(1046.5, 0.34, 'sine', 0.11, 0.26);
      this.tone(1318.5, 0.56, 'sine', 0.115, 0.36);
    } else if (rarity === 'epic') {
      this.tone(440, 0.18, 'triangle', 0.09, 0.02);
      this.tone(554.37, 0.2, 'triangle', 0.09, 0.1);
      this.tone(659.25, 0.26, 'sine', 0.095, 0.18);
      this.tone(880, 0.42, 'sine', 0.105, 0.28);
    } else {
      this.tone(392, 0.16, 'triangle', 0.085, 0.02);
      this.tone(523.25, 0.2, 'triangle', 0.085, 0.1);
      this.tone(659.25, 0.32, 'sine', 0.095, 0.19);
    }
  }
}

export const sound = new SoundEngine();
